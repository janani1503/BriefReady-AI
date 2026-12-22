from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from pathlib import Path
import os, re, json, sqlite3
import httpx
from dotenv import load_dotenv

APP_DIR = Path(__file__).resolve().parent
load_dotenv(APP_DIR / '.env')
DB_PATH = Path(os.getenv('BRIEFREADY_DB', APP_DIR / 'briefready.db'))
app = FastAPI(title='BriefReady AI API', version='2.0.0', description='Analyse client requests and produce structured, editable project briefs.')
app.add_middleware(CORSMiddleware, allow_origins=['*'], allow_credentials=True, allow_methods=['*'], allow_headers=['*'])

class AnalyzeRequest(BaseModel):
    request: str = Field(min_length=10, max_length=20000)
class UpdateRequest(BaseModel):
    brief_markdown: Optional[str] = Field(default=None, max_length=50000)
    checklist: Optional[List[bool]] = None
class Item(BaseModel):
    text: str
    reason: Optional[str] = None

SYSTEM_PROMPT = '''You are BriefReady AI, a careful requirements analyst for freelancers and small teams. Analyse ONLY facts in the client request. Never invent scope, budget, deadlines, features, platforms, or responsibilities. Return one valid JSON object with: project_title, overview, confirmed (array of {text,reason}), unclear (array of {text,reason}), missing (array of {text,reason}), questions (array of strings), deliverables (array of strings), timeline, budget, responsibilities (array of strings), brief_markdown. Confirmed means explicitly and specifically stated. Unclear means stated but vague/ambiguous. Missing means important information not stated. Generate concise, useful questions for unclear and missing items. Deliverables must be proposed as items to confirm, not promises. Use 'Not specified' where needed. Include an editable, well-structured Markdown brief.'''

def db():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    return con

def init_db():
    with db() as con:
        con.execute('''CREATE TABLE IF NOT EXISTS analyses (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, request TEXT NOT NULL, result TEXT NOT NULL, brief TEXT NOT NULL, checklist TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)''')
init_db()

def build_brief(d):
    def bullets(items): return '\n'.join('- ' + (x['text'] if isinstance(x, dict) else str(x)) for x in items) or '- None identified'
    return (f"# {d['project_title']}\n\n## Project overview\n{d['overview']}\n\n## Confirmed requirements\n{bullets(d['confirmed'])}\n\n## Unclear information\n" + '\n'.join(f"- {x['text']} — {x.get('reason','Needs clarification')}" for x in d['unclear']) + "\n\n## Missing information\n" + bullets(d['missing']) + "\n\n## Client clarification questions\n" + '\n'.join(f"{i+1}. {q}" for i,q in enumerate(d['questions'])) + "\n\n## Proposed deliverables (confirm with client)\n" + '\n'.join(f"- [ ] {x}" for x in d['deliverables']) + f"\n\n## Timeline\n{d['timeline']}\n\n## Budget\n{d['budget']}\n\n## Responsibilities\n" + bullets(d['responsibilities']))

def fallback_analysis(text: str) -> Dict[str, Any]:
    clean = re.sub(r'\s+', ' ', text).strip(); low = clean.lower()
    sentences = [s.strip(' .') for s in re.split(r'(?<=[.!?])\s+', clean) if s.strip()]
    confirmed, unclear, missing = [], [], []
    vague = r'\b(modern|simple|user[- ]friendly|quickly|soon|asap|cheap|best|attractive|secure|scalable|easy|fast|high[- ]quality|professional|intuitive|basic|advanced)\b'
    for s in sentences:
        if re.search(vague, s, re.I): unclear.append({'text': s, 'reason': 'Contains subjective or time-ambiguous wording; define measurable acceptance criteria.'})
        else: confirmed.append({'text': s, 'reason': 'Explicitly stated in the client request.'})
    checks = [
      ('Project scope and page/screen count', r'\b\d+\s*(pages?|screens?|views?)\b|\b(pages?|screens?)\b', 'How many pages or screens are required, and what should each contain?'),
      ('Required features and functionality', r'\b(feature|function|booking|payment|login|search|dashboard|cart|checkout|form|chat|catalog|product listing)\w*\b', 'Which specific features and user actions must the project support?'),
      ('Target users and audience', r'\b(customer|user|audience|client|visitor|student|admin|buyer|seller)\w*\b', 'Who are the primary users, and are there different user roles?'),
      ('Content and assets responsibility', r'\b(content|copy|text|image|logo|photo|asset)s?\b', 'Will you provide the text, images, logo and other content, or should the project team create them?'),
      ('Delivery date and milestones', r'\b(by|before|on)\s+(\w+\s+)?\d{1,2}|\b(deadline|date|week|month|milestone|within\s+\d+)\b', 'What is the required delivery date, and are there review milestones?'),
      ('Budget and payment terms', r'(₹|\$|€|\bbudget\b|\bcost\b|\bprice\b|\bpayment\b|\brate\b)', 'What is the approved budget and preferred payment schedule?'),
      ('Platform and technical preferences', r'\b(wordpress|shopify|react|website|web app|android|ios|mobile|hosting|domain|desktop)\b', 'Do you have a preferred platform, technology, hosting provider or domain?'),
      ('Integrations and third-party services', r'\b(api|integration|third[- ]party|gateway|crm|erp|whatsapp|maps)\b', 'Are any third-party services, APIs or integrations required?'),
      ('Design references and branding', r'\b(brand|colour|color|design|reference|figma|wireframe|style guide)\b', 'Can you share brand guidelines, design references or preferred visual examples?'),
      ('Testing and acceptance criteria', r'\b(test|acceptance|approval|criteria|review|quality assurance|qa)\b', 'What criteria will be used to review and approve the completed project?')]
    questions=[]
    for label, pattern, question in checks:
        if not re.search(pattern, low): missing.append({'text':label,'reason':'Not specified in the request.'}); questions.append(question)
    for item in unclear: questions.append("Could you define this more precisely: '"+item['text']+"'? Please share measurable expectations.")
    if not questions: questions=['Are there any constraints, integrations or acceptance criteria the team should know about?']
    title = sentences[0][:72] if sentences else 'New project'
    title = re.sub(r'^(please|i need|we need|can you)\s+', '', title, flags=re.I).strip().capitalize()
    title = re.sub(r'[.!?]+$', '', title) or 'New project'
    d={'project_title':title,'overview':clean[:700], 'confirmed':confirmed or [{'text':'A project request was provided.','reason':'Request received.'}], 'unclear':unclear,'missing':missing,'questions':questions,
       'deliverables':['Agreed project scope and requirements document','Implementation of client-approved features','Testing and review against agreed acceptance criteria','Handover notes and agreed final assets'],
       'timeline':'Not specified — confirm the delivery date and milestones with the client.','budget':'Not specified — confirm the approved budget and payment terms with the client.',
       'responsibilities':['Client: confirm scope, priorities, content/assets, access and acceptance criteria.','Project team: estimate, implement, test and hand over only the agreed deliverables.'], 'ai_mode':'Local smart analysis · no API key required'}
    d['brief_markdown']=build_brief(d); return d

async def call_ai(request_text: str):
    key=os.getenv('OPENAI_API_KEY')
    if not key: return None
    base=os.getenv('OPENAI_BASE_URL','https://api.openai.com/v1').rstrip('/'); model=os.getenv('OPENAI_MODEL','gpt-4o-mini')
    async with httpx.AsyncClient(timeout=60) as client:
        r=await client.post(f'{base}/chat/completions',headers={'Authorization':f'Bearer {key}'},json={'model':model,'response_format':{'type':'json_object'},'messages':[{'role':'system','content':SYSTEM_PROMPT},{'role':'user','content':request_text}]})
        r.raise_for_status(); data=json.loads(r.json()['choices'][0]['message']['content'])
    required=['project_title','overview','confirmed','unclear','missing','questions','deliverables','timeline','budget','responsibilities']
    if any(k not in data for k in required): raise ValueError('AI response is missing required fields')
    data['ai_mode']='AI-powered analysis'; data['brief_markdown']=data.get('brief_markdown') or build_brief(data)
    return data

@app.get('/api/health')
def health(): return {'status':'ok','service':'BriefReady AI','database':'sqlite','ai_configured':bool(os.getenv('OPENAI_API_KEY'))}

@app.post('/api/analyze')
async def analyze(payload: AnalyzeRequest):
    try: result=await call_ai(payload.request) or fallback_analysis(payload.request)
    except httpx.HTTPError as e: raise HTTPException(502, f'AI provider request failed: {e}')
    except Exception as e: raise HTTPException(500, f'Analysis failed: {e}')
    with db() as con:
        cur=con.execute('INSERT INTO analyses(title,request,result,brief,checklist) VALUES(?,?,?,?,?)',(result['project_title'],payload.request,json.dumps(result),result['brief_markdown'],json.dumps([False]*len(result['deliverables']))))
        result['id']=cur.lastrowid
    return result

@app.get('/api/history')
def history():
    with db() as con: rows=con.execute('SELECT id,title,request,result,brief,checklist,created_at,updated_at FROM analyses ORDER BY id DESC LIMIT 100').fetchall()
    out=[]
    for r in rows:
        d=json.loads(r['result']); d.update({'id':r['id'],'brief_markdown':r['brief'],'checklist':json.loads(r['checklist']),'created_at':r['created_at'],'updated_at':r['updated_at'],'request':r['request']}); out.append(d)
    return out

@app.get('/api/history/{analysis_id}')
def get_analysis(analysis_id:int):
    with db() as con: r=con.execute('SELECT * FROM analyses WHERE id=?',(analysis_id,)).fetchone()
    if not r: raise HTTPException(404,'Analysis not found')
    d=json.loads(r['result']); d.update({'id':r['id'],'request':r['request'],'brief_markdown':r['brief'],'checklist':json.loads(r['checklist']),'created_at':r['created_at']}); return d

@app.put('/api/history/{analysis_id}')
def update_analysis(analysis_id:int,payload:UpdateRequest):
    with db() as con:
        r=con.execute('SELECT * FROM analyses WHERE id=?',(analysis_id,)).fetchone()
        if not r: raise HTTPException(404,'Analysis not found')
        brief=payload.brief_markdown if payload.brief_markdown is not None else r['brief']
        checklist=json.dumps(payload.checklist) if payload.checklist is not None else r['checklist']
        con.execute('UPDATE analyses SET brief=?,checklist=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',(brief,checklist,analysis_id))
    return {'status':'saved','id':analysis_id}

@app.delete('/api/history/{analysis_id}')
def delete_analysis(analysis_id:int):
    with db() as con: cur=con.execute('DELETE FROM analyses WHERE id=?',(analysis_id,))
    if cur.rowcount==0: raise HTTPException(404,'Analysis not found')
    return {'status':'deleted','id':analysis_id}

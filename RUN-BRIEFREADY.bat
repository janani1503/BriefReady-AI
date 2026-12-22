@echo off
setlocal
cd /d "%~dp0"
title BriefReady AI - Setup and Launch

echo ======================================================
echo              BriefReady AI - First-time setup
echo ======================================================
echo.
where py >nul 2>nul
if errorlevel 1 (
  echo ERROR: Python launcher not found. Install Python 3.10 or newer from https://www.python.org/downloads/
  echo During installation, enable Add Python to PATH.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js and npm not found. Install the LTS version from https://nodejs.org/
  pause
  exit /b 1
)

echo [1/4] Preparing Python environment...
if not exist "backend\.venv\Scripts\python.exe" py -m venv "backend\.venv"
if errorlevel 1 goto failed
"backend\.venv\Scripts\python.exe" -m pip install --upgrade pip
if errorlevel 1 goto failed
"backend\.venv\Scripts\python.exe" -m pip install -r "backend\requirements.txt"
if errorlevel 1 goto failed

if not exist "backend\.env" copy "backend\.env.example" "backend\.env" >nul

echo.
echo [2/4] Installing frontend packages (first run only)...
if not exist "frontend\node_modules" (
  pushd frontend
  call npm install
  if errorlevel 1 (popd & goto failed)
  popd
)

echo.
echo [3/4] Starting backend and frontend...
start "BriefReady AI Backend" cmd /k "cd /d "%~dp0backend" && .venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000"
start "BriefReady AI Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo [4/4] Waiting for the local servers to start...
timeout /t 10 /nobreak >nul
start "" "http://localhost:5173"
echo.
echo BriefReady AI should open in your browser.
echo Keep both black terminal windows open while using the app.
echo If the browser says it cannot connect, wait a little and refresh.
echo Backend API: http://localhost:8000/docs
echo Frontend:     http://localhost:5173
pause
exit /b 0

:failed
echo.
echo SETUP FAILED. Check the error above. Make sure you have internet access
 echo for the first-time package installation, then run this file again.
pause
exit /b 1

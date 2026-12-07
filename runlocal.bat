@echo off
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Loi: Chua cai dat Node.js ^(>= 18^). Tai tai https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Dang cai dat thu vien ^(npm install^)...
  call npm install
  if %errorlevel% neq 0 (
    echo Cai dat thu vien that bai.
    pause
    exit /b 1
  )
)

echo Dang khoi dong The Memory Book ^(1967 - 2027^)...
call npm run dev -- --open --port 5173
pause

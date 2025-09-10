@echo off
echo Starting Mini CRM Platform...
echo.

echo Checking prerequisites...

:: Check Node.js
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed or not in PATH
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

echo [OK] Node.js found

:: Start MongoDB (Windows users typically use MongoDB as a service)
echo.
echo Please ensure MongoDB is running as a service or start it manually
echo.

:: Start Redis (Windows users need to start Redis manually or use WSL)
echo Please ensure Redis is running (use WSL or Redis for Windows)
echo.

:: Install and start backend
echo.
echo Installing backend dependencies...
cd backend
call npm install

echo.
echo Starting backend server...
start cmd /k "npm run dev"

:: Wait a moment for backend to start
timeout /t 5 /nobreak >nul

:: Install and start frontend
echo.
echo Installing frontend dependencies...
cd ..\frontend
call npm install

echo.
echo Starting frontend...
start cmd /k "npm run dev"

echo.
echo ====================================
echo Mini CRM Platform is starting!
echo ====================================
echo.
echo Backend:  http://localhost:5000
echo Frontend: http://localhost:3000
echo API Docs: http://localhost:5000/api-docs
echo.
echo Close this window to keep services running
pause
@echo off
setlocal enabledelayedexpansion

:: File Share Development Startup Script for Windows

echo 🚀 Starting File Share Development Environment
echo.

:: Check Java
echo Checking prerequisites...
java -version >nul 2>&1
if errorlevel 1 (
    echo ❌ Java is not installed. Please install Java 21+ and try again.
    pause
    exit /b 1
)

:: Check Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js is not installed. Please install Node.js 18+ and try again.
    pause
    exit /b 1
)

echo ✅ Java and Node.js found
echo.

:: Check for pnpm, fall back to npm
pnpm --version >nul 2>&1
if errorlevel 1 (
    set PACKAGE_MANAGER=npm
    echo ⚠️  pnpm not found, using npm
) else (
    set PACKAGE_MANAGER=pnpm
    echo ✅ pnpm found
)

echo.

:: Get user choice
if "%1"=="server" goto start_server
if "%1"=="backend" goto start_server
if "%1"=="client" goto start_client
if "%1"=="frontend" goto start_client

echo Choose how to start the development environment:
echo 1) Start both server and client in parallel (recommended)
echo 2) Start server only
echo 3) Start client only
echo.
set /p choice="Enter your choice (1-3) [1]: "
if "%choice%"=="" set choice=1

if "%choice%"=="1" goto start_both
if "%choice%"=="2" goto start_server
if "%choice%"=="3" goto start_client

echo Invalid choice. Exiting.
pause
exit /b 1

:start_both
echo Starting both services...
echo Server will start on http://localhost:8080
echo Client will start on http://localhost:5173
echo.
echo Press Ctrl+C to stop both services
echo.

:: Start server in a new window
start "File Share Server" cmd /c "cd server && gradlew.bat bootRun"

:: Wait for server to start
timeout /t 5 /nobreak >nul

:: Start client in current window
cd client

:: Copy environment file if it doesn't exist
if not exist ".env.local" (
    if exist "env.example" (
        copy "env.example" ".env.local" >nul
        echo ✅ Created .env.local from env.example
    ) else (
        echo ⚠️  env.example not found, using default environment
    )
)

:: Install dependencies if node_modules doesn't exist
if not exist "node_modules" (
    echo Installing dependencies...
    %PACKAGE_MANAGER% install
)

echo Starting Vite dev server...
%PACKAGE_MANAGER% run dev
goto end

:start_server
echo Starting server...
cd server
echo Running Spring Boot application...
gradlew.bat bootRun
goto end

:start_client
echo Starting client...
cd client

:: Copy environment file if it doesn't exist
if not exist ".env.local" (
    if exist "env.example" (
        copy "env.example" ".env.local" >nul
        echo ✅ Created .env.local from env.example
    ) else (
        echo ⚠️  env.example not found, using default environment
    )
)

:: Install dependencies if node_modules doesn't exist
if not exist "node_modules" (
    echo Installing dependencies...
    %PACKAGE_MANAGER% install
)

echo Starting Vite dev server...
%PACKAGE_MANAGER% run dev
goto end

:end
pause

@echo off
chcp 65001 >nul
setlocal
title Growing Stars 2 - Development setup
pushd "%~dp0GS2_Town" || goto :failure
where node >nul 2>nul || goto :runtime
where npm >nul 2>nul || goto :runtime
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||a===22&&b>=12?0:1)"
if errorlevel 1 goto :runtime
if not exist "node_modules\.bin\vite.cmd" (
  echo 의존성을 설치합니다.
  call npm ci --no-audit --no-fund
  if errorlevel 1 goto :failure
)
call npm run build
if errorlevel 1 goto :failure
call npm test
if errorlevel 1 goto :failure
set "GS2_PORT=0"
node server/main.mjs --check
if errorlevel 1 goto :failure
popd
echo.
echo 준비가 끝났습니다. 그로잉스타즈2_실행.cmd를 열거나 GS2_Town에서 npm run dev를 실행하세요.
if /i not "%~1"=="--check" pause
exit /b 0
:runtime
echo Node.js 22.12 이상과 npm이 필요합니다. 이 프로젝트는 Node.js 24에서 검증했습니다.
:failure
echo 설치 또는 검사 중 문제가 생겼습니다. 위 메시지를 확인하세요.
if /i not "%~1"=="--check" pause
exit /b 1

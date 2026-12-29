@echo off
chcp 65001 >nul
title Growing Stars 2 - Unjeong
cd /d "%~dp0GS2_Town"
if not exist "server\main.mjs" goto :missing
where node >nul 2>nul
if errorlevel 1 goto :runtime
set "GS2_BUILD="
if not exist "dist\index.html" set "GS2_BUILD=1"
if not exist "dist\map\unjeong.json" set "GS2_BUILD=1"
if not exist "dist\map\unjeong-solids.json" set "GS2_BUILD=1"
if defined GS2_BUILD (
  echo 첫 실행에 필요한 파일을 준비합니다.
  call npm run build
  if errorlevel 1 goto :error
)
if "%~1"=="--check" (
  node server\main.mjs --check
) else (
  node server\main.mjs --all
)
if errorlevel 1 goto :error
exit /b 0
:missing
echo GS2_Town 폴더를 실행 파일과 같은 곳에 두세요.
goto :error
:runtime
echo 이 컴퓨터에는 Node.js 22.18 이상이 필요합니다.
:error
echo 실행을 완료하지 못했습니다. 위 안내를 확인해 주세요.
pause
exit /b 1

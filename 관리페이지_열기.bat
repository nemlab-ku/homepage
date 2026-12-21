@echo off
chcp 65001 >nul
cd /d "%~dp0"
title NEM Lab 홈페이지 관리
echo.
echo  NEM Lab 홈페이지 관리 페이지를 여는 중입니다...
echo  (이 검은 창은 다 고칠 때까지 닫지 마세요)
echo.
node tools\prepare_todo.mjs >nul 2>&1
start "NEM-site" /min python -m http.server 8791 --bind 127.0.0.1
set "GIT_REPO_DIRECTORY=%~dp0."
start "NEM-admin" /min cmd /c npx -y decap-server
timeout /t 8 /nobreak >nul
start "" "http://localhost:8791/admin/"
echo  브라우저에 관리 페이지가 열렸습니다.
echo  왼쪽 "Login" 버튼을 누르면 바로 들어갑니다.
echo.
echo  다 고쳤으면 이 창을 클릭하고 아무 키나 누르세요.
echo  홈페이지에 반영한 뒤 미리보기를 열어 드립니다.
pause >nul
echo.
echo  반영하는 중... (논문 목록도 새로 받아서 1분쯤 걸릴 수 있어요)
node tools\build_site.mjs
start "" "http://localhost:8791/"
echo.
echo  완료! 미리보기에서 확인한 뒤 아무 키나 누르면 정리하고 닫힙니다.
pause >nul
taskkill /fi "WINDOWTITLE eq NEM-site*" /t /f >nul 2>&1
taskkill /fi "WINDOWTITLE eq NEM-admin*" /t /f >nul 2>&1

@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ========================================================
echo   浪漫粉色 3D 粒子圣诞树 · 本地服务启动中 (端口 5200)
echo   用 localhost 打开可完整启用摄像头 AI 隔空手势与原声
echo ========================================================
start "" "http://localhost:5200"
node server.mjs
pause

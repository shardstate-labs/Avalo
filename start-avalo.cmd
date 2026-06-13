@echo off
REM Levanta Avalo en http://localhost:3010 (build de produccion).
REM Si cambiaste codigo, corre antes:  cd packages\web && npx next build
cd /d "%~dp0packages\web"
echo Avalo arrancando en http://localhost:3010 ...
npx next start -p 3010

@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js n'est pas installe. Installe Node.js LTS, puis relance ce fichier.
  echo Telechargement officiel : https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
  echo Installation initiale de Campus Atlas. Une connexion Internet est necessaire.
  call npm install --legacy-peer-deps --fetch-retries=5 --fetch-timeout=300000
  if errorlevel 1 (
    echo L'installation a echoue. Relance ce fichier lorsque la connexion Internet fonctionne.
    pause
    exit /b 1
  )
)

call npm run dev -- --open
if errorlevel 1 pause

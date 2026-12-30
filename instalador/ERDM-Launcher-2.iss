; ============================================================================
;  El Rincón de Minecraft Launcher — instalador
;
;  Empaqueta una copia portable de Prism Launcher con la instancia del modpack
;  ya dentro, y deja un acceso directo que abre el pack DIRECTAMENTE, sin pasar
;  por la ventana de selección de instancias.
;
;  IMPORTANTE: este script empaqueta la carpeta "payload\", no la carpeta
;  portable original. Ejecuta ANTES:
;
;      .\build-payload.ps1
;
;  build-payload.ps1 deja fuera tu mundo, tu cuenta de Microsoft, las cachés y
;  el repo git del pack, y limpia las rutas absolutas de tu máquina. Empaquetar
;  la carpeta original directamente distribuiría 2,3 GB con tus datos dentro.
;
;  Compilar:
;      "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" ERDM-Launcher.iss
; ============================================================================


; ---------------------------------------------------------------------------
;  Ajustes que querrás tocar
; ---------------------------------------------------------------------------
; ISCC /DPrueba saca un instalador que no se mezcla con el de verdad (otro nombre, otro AppId)
#ifdef Prueba
  #define Marca      "Rincon Prueba"
#else
  #define Marca      "El Rincón de Minecraft Launcher"
#endif
#ifdef Prueba
  #define MarcaCorta "Rincon Prueba"
#else
  #define MarcaCorta "ERDM Launcher"
#endif
#define Version      "2.5.1"
#define Autor        "Samukis"
; Rincon.exe es el launcher; Prism sigue debajo y gestiona las cuentas
#define Ejecutable   "Rincon.exe"
#define Prism        "prismlauncher.exe"
#define Rincon       "..\..\..\ERDM_El Rincón de Minecraft\ERDM_Server de Desarrollo\Development\ERDM_LauncherNuevo\Rincon.exe"
; ID de la instancia = nombre de la carpeta dentro de instances\
#define InstanceID   "ERDM-Official"
; Carpeta preparada por build-payload.ps1
#define Payload      "payload"


[Setup]
; AppId identifica el producto entre versiones. NO lo cambies al publicar
; actualizaciones: es lo que hace que se instale encima en vez de duplicarse.
#ifdef Prueba
AppId=RinconPrueba
OutputDir=dist-prueba
#else
AppId={{C03AA76D-36B4-4F12-A9E2-36D86AC5E4FC}
OutputDir=dist
#endif
AppName={#Marca}
AppVersion={#Version}
AppVerName={#Marca} {#Version}
AppPublisher={#Autor}
VersionInfoVersion={#Version}
VersionInfoDescription={#Marca}

; --- Sin permisos de administrador ---
; lowest + localappdata evita el UAC por completo. Prism en modo portable
; necesita escribir en su propia carpeta, así que Program Files sería peor:
; obligaría a elevar y podría chocar con la virtualización de Windows.
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
#ifdef Prueba
DefaultDirName={localappdata}\RinconPrueba
#else
DefaultDirName={localappdata}\{#InstanceID}
#endif
DefaultGroupName={#Marca}

; --- Instalación limpia, sin preguntas de más ---
; "auto" oculta las páginas al actualizar (cuando ya existe el AppId) y las
; muestra en una instalación nueva. Ponlos a "yes" para no preguntar nunca.
DisableDirPage=auto
DisableProgramGroupPage=auto
DisableWelcomePage=yes
DisableReadyPage=no
ShowLanguageDialog=no

; --- Sólo 64 bits: el Prism empaquetado es x64 ---
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible

; --- Salida ---
OutputBaseFilename=ERDM-Launcher-Setup-{#Version}
SetupIconFile=assets\ERDM.ico
UninstallDisplayIcon={app}\ERDM.ico
UninstallDisplayName={#Marca}

; --- Compresión ---
; El payload son sobre todo .jar y .zip (ya comprimidos), así que solid+lzma2
; aporta poco sobre ellos pero sí sobre los DLL de Qt. Si compilar se te hace
; lento mientras pruebas, baja a "lzma2/fast".
Compression=lzma2/max
SolidCompression=yes

; Aviso de espacio: el payload ligero ronda los 150 MB
DirExistsWarning=no
AllowNoIcons=yes


[Languages]
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"


[Tasks]
; Checkbox marcado por defecto para el acceso directo del escritorio.
; Quita "checkedonce" si prefieres que salga marcado también al actualizar.
Name: "desktopicon"; Description: "Crear un acceso directo en el &escritorio"; \
    GroupDescription: "Accesos directos:"; Flags: checkedonce


[Files]
; --- El launcher y Prism ---
; Lo del programa se reemplaza siempre; lo del jugador, nunca.
Source: "{#Rincon}"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Payload}\*"; DestDir: "{app}"; \
    Excludes: "\instances,\prismlauncher.cfg,accounts.json"; \
    Flags: recursesubdirs createallsubdirs ignoreversion
Source: "{#Payload}\prismlauncher.cfg"; DestDir: "{app}"; Flags: onlyifdoesntexist

; --- Piezas nuestras dentro de la instancia ---
Source: "{#Payload}\instances\{#InstanceID}\minecraft\packwiz-sync.bat"; DestDir: "{app}\instances\{#InstanceID}\minecraft"; Flags: ignoreversion
Source: "{#Payload}\instances\{#InstanceID}\minecraft\packwiz-installer*.jar"; DestDir: "{app}\instances\{#InstanceID}\minecraft"; Flags: ignoreversion
Source: "{#Payload}\instances\{#InstanceID}\minecraft\erdm-launcher.ps1"; DestDir: "{app}\instances\{#InstanceID}\minecraft"; Flags: ignoreversion
Source: "{#Payload}\instances\{#InstanceID}\minecraft\erdm-logica\*"; DestDir: "{app}\instances\{#InstanceID}\minecraft\erdm-logica"; Flags: ignoreversion recursesubdirs

; --- La instancia, solo si es una instalación nueva ---
; Quien ya jugaba conserva sus mods, su config, sus controles, su memoria y su lista de servidores.
; Los mods, packs de recursos y shaders no viajan: Rincon.exe baja los de hoy al abrirse.
; Es del jugador: desinstalar no la borra. Fuera quedan el historial de videos y el enderchest del PC donde se arma
Source: "{#Payload}\instances\*"; DestDir: "{app}\instances"; Check: EsNueva; \
    Excludes: "\{#InstanceID}\minecraft\mods,\{#InstanceID}\minecraft\resourcepacks,\{#InstanceID}\minecraft\shaderpacks,\{#InstanceID}\minecraft\erdm-defaults,\{#InstanceID}\minecraft\packwiz.json,\{#InstanceID}\minecraft\pack.toml,\{#InstanceID}\minecraft\index.toml,\{#InstanceID}\minecraft\data\surveyor,watched-videos.json,shulkerboxtooltip_mp_ender_chest_cache.dat"; \
    Flags: recursesubdirs createallsubdirs onlyifdoesntexist uninsneveruninstall

; --- Icono para los accesos directos ---
; Se copia a {app} para que la ruta del icono sea estable y no dependa de
; ningún archivo dentro de la instancia (packwiz podría reemplazarlos).
Source: "assets\ERDM.ico"; DestDir: "{app}"; Flags: ignoreversion


[Icons]
; --- Acceso directo principal: abre el launcher del Rincón ---
; WorkingDir debe ser {app}: Prism en modo portable resuelve portable.txt,
; instances\ y java\ de forma relativa a su propia carpeta.
Name: "{group}\{#Marca}"; Filename: "{app}\{#Ejecutable}"; \
    WorkingDir: "{app}"; IconFilename: "{app}\ERDM.ico"; \
    Comment: "Jugar en El Rincón de Minecraft"

Name: "{autodesktop}\{#Marca}"; Filename: "{app}\{#Ejecutable}"; \
    WorkingDir: "{app}"; IconFilename: "{app}\ERDM.ico"; \
    Comment: "Jugar en El Rincón de Minecraft"; Tasks: desktopicon

; --- Acceso secundario: abre la ventana del launcher ---
; Útil para iniciar sesión, ver la consola o cambiar ajustes cuando algo falla.
Name: "{group}\{#MarcaCorta} (cuentas y ajustes de Prism)"; \
    Filename: "{app}\{#Prism}"; WorkingDir: "{app}"; \
    IconFilename: "{app}\ERDM.ico"; \
    Comment: "Abrir Prism Launcher para gestionar cuentas y ajustes"

Name: "{group}\Desinstalar {#MarcaCorta}"; Filename: "{uninstallexe}"


[Run]
; Lanzar al terminar. nowait+skipifsilent para no bloquear el instalador ni
; abrir nada en instalaciones desatendidas (/SILENT).
Filename: "{app}\{#Ejecutable}"; \
    WorkingDir: "{app}"; \
    Description: "Jugar ahora"; \
    Flags: nowait postinstall skipifsilent


[InstallDelete]
; El nombre viejo del acceso secundario
Type: files; Name: "{group}\{#MarcaCorta} (ventana del launcher).lnk"


[UninstallDelete]
; Datos del launcher nuevo. Los mods del jugador (tus-mods*) se dejan.
Type: filesandordirs; Name: "{app}\rincon\webview"
Type: filesandordirs; Name: "{app}\rincon\companera"
Type: files;          Name: "{userprograms}\Lar App.lnk"
Type: files;          Name: "{userprograms}\El Rincón.lnk"
Type: files;          Name: "{app}\LarApp.ico"
Type: filesandordirs; Name: "{app}\rincon\ui-*"
Type: files;          Name: "{app}\rincon\*.*"
Type: files;          Name: "{app}\Rincon.exe.anterior"
Type: files;          Name: "{app}\Rincon.exe.viejo-*"
Type: files;          Name: "{app}\Rincon-nuevo.exe"
; Al desinstalar se borra lo que Prism y los mods generan en tiempo de
; ejecución. Se deja intacto instances\...\saves: si el jugador tiene mundos
; de un solo jugador, no se los borramos por sorpresa.
Type: filesandordirs; Name: "{app}\cache"
Type: filesandordirs; Name: "{app}\meta"
Type: filesandordirs; Name: "{app}\logs"
Type: filesandordirs; Name: "{app}\assets"
Type: filesandordirs; Name: "{app}\libraries"
Type: filesandordirs; Name: "{app}\java"
Type: filesandordirs; Name: "{app}\instances\{#InstanceID}\minecraft\logs"
Type: filesandordirs; Name: "{app}\instances\{#InstanceID}\minecraft\.fabric"
Type: filesandordirs; Name: "{app}\instances\{#InstanceID}\minecraft\dreamdisplays"
Type: filesandordirs; Name: "{app}\instances\{#InstanceID}\minecraft\libs"
; .voxy/.vss: caché de LODs de Voxy (RocksDB/LMDB). El propio mod la deja
; crecer sin límite mientras se juega -- puede ser mucho más que los 550 MB
; que llegamos a repartir por error en 1.1.0-1.1.2 (ver build-payload.ps1).
; Sin esto, desinstalar dejaba ese dato huérfano en disco para siempre.
Type: filesandordirs; Name: "{app}\instances\{#InstanceID}\minecraft\.voxy"
Type: filesandordirs; Name: "{app}\instances\{#InstanceID}\minecraft\.vss"
Type: filesandordirs; Name: "{app}\instances\{#InstanceID}\minecraft\crash-reports"
; Logica auto-descargada del launcher (1.4.0) y su registro.
Type: filesandordirs; Name: "{app}\instances\{#InstanceID}\minecraft\erdm-logica"
Type: files;          Name: "{app}\instances\{#InstanceID}\minecraft\erdm-launcher.log"
Type: files;          Name: "{app}\metacache"
Type: files;          Name: "{app}\instances\{#InstanceID}\minecraft\packwiz-installer.jar"


[Code]
var
  YaMirado, Nueva: Boolean;

{ Se decide una sola vez, antes de copiar nada: a mitad de la instalación la carpeta ya existiría. }
function EsNueva(): Boolean;
begin
  if not YaMirado then
  begin
    Nueva := not FileExists(ExpandConstant('{app}\instances\{#InstanceID}\instance.cfg'));
    YaMirado := True;
  end;
  Result := Nueva;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssInstall then
  begin
    YaMirado := False;
    EsNueva();
  end;
end;

{ Aviso si Prism está abierto: en modo portable reescribe sus .cfg al cerrarse
  y podría deshacer lo que acabamos de instalar. }
function InitializeSetup(): Boolean;
var
  Salida: Integer;
begin
  Result := True;
  if Exec('cmd.exe', '/C tasklist /FI "IMAGENAME eq prismlauncher.exe" | find /I "prismlauncher.exe"',
          '', SW_HIDE, ewWaitUntilTerminated, Salida) then
  begin
    if Salida = 0 then
      Result := MsgBox('Prism Launcher está abierto.' + #13#10#13#10 +
                       'Ciérralo antes de continuar: si sigue abierto puede ' +
                       'sobrescribir la configuración recién instalada.' + #13#10#13#10 +
                       '¿Continuar de todas formas?',
                       mbConfirmation, MB_YESNO) = IDYES;
  end;
end;

using System;using System.IO;using System.IO.Compression;using System.Collections.Generic;using System.Linq;using System.Web.Script.Serialization;using Rincon;
static class T{static int mal;static void Es(string q,bool b){Console.WriteLine((b?"ok   ":"MAL  ")+q);if(!b)mal++;}
static void Jar(string f){using(var z=ZipFile.Open(f,ZipArchiveMode.Create))using(var w=new StreamWriter(z.CreateEntry("a.txt").Open()))w.Write(new string('x',5000)+Guid.NewGuid());}
static string H(string f){using(var h=System.Security.Cryptography.SHA512.Create())return string.Concat(h.ComputeHash(File.ReadAllBytes(f)).Select(b=>b.ToString("x2")));}
static int Main(){string mc="/tmp/x/mc";if(Directory.Exists(mc))Directory.Delete(mc,true);foreach(var d in new[]{"mods","logs","crash-reports"})Directory.CreateDirectory(mc+"/"+d);
 foreach(var n in "abcde")Jar(mc+"/mods/"+n+".jar");
 var man="{"+string.Join(",","abcde".Select(n=>"\"mods/"+n+".pw.toml\":{\"cachedLocation\":\"mods/"+n+".jar\",\"linkedFileHash\":{\"type\":\"sha512\",\"value\":\""+H(mc+"/mods/"+n+".jar")+"\"}}"))+",\"config/x.toml\":{\"cachedLocation\":\"config/x.toml\"},\"mods/server.pw.toml\":{\"cachedLocation\":null}}";
 var m=new JavaScriptSerializer().Deserialize<Dictionary<string,object>>(man);
 Es("todo sano",Salud.Danados(mc,m,false).Count==0&&Salud.Danados(mc,m,true).Count==0);
 File.Delete(mc+"/mods/a.jar");File.Move(mc+"/mods/b.jar",mc+"/mods/b.jar.disabled");var c=File.ReadAllBytes(mc+"/mods/c.jar");File.WriteAllBytes(mc+"/mods/c.jar",c.Take(c.Length/2).ToArray());File.Delete(mc+"/mods/d.jar");Jar(mc+"/mods/d.jar");
 Func<bool,string> v=x=>string.Join(",",Salud.Danados(mc,m,x).Select(Path.GetFileName));
 Es("rápida: falta a, c cortado, b apagado vale: "+v(false),v(false)=="a.jar,c.jar");Es("completa ve d cambiado: "+v(true),v(true)=="a.jar,c.jar,d.jar");
 var ya=DateTime.UtcNow.AddSeconds(-5);string L=mc+"/logs/latest.log",C=mc+"/crash-reports/crash-1.txt",J=mc+"/hs_err_pid1.log";
 Action lim=()=>{foreach(var f in new[]{L,C,J})File.Delete(f);};
 File.WriteAllText(L,"[main/INFO] Stopping!");Es("cierre normal",Salud.PorQue(mc,ya,0)==null);
 var r=Salud.PorQue(mc,ya,1);Es("código 1 sin pista: "+r.Texto,r.Ayuda=="reparar");
 File.WriteAllText(C,"---- Minecraft Crash Report ----\nDescription: Ticking\n\njava.lang.OutOfMemoryError: Java heap space\n\tat x");r=Salud.PorQue(mc,ya,-1);Es("memoria",r.Ayuda=="memoria"&&r.Detalle.Contains("OutOfMemory"));
 Es("informe viejo no cuenta",Salud.PorQue(mc,DateTime.UtcNow.AddHours(1),0)==null);
 lim();File.WriteAllText(L,"[main/ERROR]: Incompatible mods found!\nnet.fabricmc.loader.impl.FormattedException: Some of your mods are incompatible\n - Mod 'Mi Minimapa' (minimapa) 1.0 requires version 26.2");r=Salud.PorQue(mc,ya,1);Es("mods: "+r.Texto,r.Ayuda=="mods"&&r.Texto.Contains("Mi Minimapa"));
 lim();File.WriteAllText(L,"x");File.WriteAllText(J,"# EXCEPTION_ACCESS_VIOLATION (0xc0000005)\n# Problematic frame:\n# C  [nvoglv64.dll+0x123]");r=Salud.PorQue(mc,ya,1);Es("video",r.Texto.Contains("tarjeta de video"));
 lim();File.WriteAllText(J,"# There is insufficient memory for the Java Runtime Environment to continue.");r=Salud.PorQue(mc,ya,1);Es("poca libre",r.Ayuda=="memoria");
 lim();File.WriteAllText(C,"Description: Render Frame\n\njava.lang.IllegalStateException: VK_ERROR_OUT_OF_DEVICE_MEMORY: Failed to allocate VkBuffer");r=Salud.PorQue(mc,ya,-1);Es("vulkan: "+r.Texto,r.Texto.Contains("tarjeta")&&!r.SinCausa&&Salud.FallaGrafica(mc,ya)!=null);
 lim();File.WriteAllText(L,"[Render thread/WARN]: VK_ERROR_OUT_OF_DATE_KHR");Es("aviso normal de Vulkan no cuenta",Salud.FallaGrafica(mc,ya)==null);
 var op=new Opciones(mc);Es("distancia nueva",op.DistanciaLigera(6)&&File.ReadAllText(mc+"/options.txt").Contains("renderDistance:6"));
 File.WriteAllText(mc+"/options.txt","renderDistance:16\npreferredGraphicsBackend:\"default\"\n");Es("distancia elegida se respeta",!op.DistanciaLigera(6));
 Es("opengl",op.UsarOpenGL()&&!op.UsarOpenGL()&&File.ReadAllText(mc+"/options.txt").Contains("preferredGraphicsBackend:\"opengl\""));
 lim();r=Salud.PorQue(mc,ya,1);Es("no abrió",r.Titulo.Contains("no llegó"));
 lim();File.WriteAllText(L,"org.spongepowered.asm.mixin.transformer.throwables.MixinApplyError: Mixin [a.json:B from mod zoomify] from phase");r=Salud.PorQue(mc,ya,1);Es("mixin: "+r.Texto,r.Texto.Contains("zoomify"));
 string s=Salud.Limpio("C:\\Users\\José Pérez\\AppData\\x accessToken: abcdef123456789 eyJhbGciOi.eyJzdWIiOi.sig-na ana@correo.com 10.0.0.5:25565 D:\\juegos\\jperez\\a session id is abcdefghijkl123","C:\\Users\\José Pérez","jperez");Console.WriteLine(s);
 Es("limpio",!s.Contains("José")&&!s.Contains("abcdef")&&!s.Contains("eyJ")&&!s.Contains("ana@")&&!s.Contains("10.0")&&!s.Contains("jperez")&&!s.Contains("abcdefghijkl123"));
 var s6=Salud.Limpio("2026-12-23 18:20:31 desde 2800:200:e8f0:1a::5 y fe80::1 o ::1 con [0:0:0:0:0:0:0:1]; owner jperez, jperezoso; Foo::bar","C:\\Users\\jperez","jperez");Console.WriteLine(s6);Es("ipv6 y usuario suelto",s6.Contains("18:20:31")&&!s6.Contains("2800")&&!s6.Contains("fe80")&&!s6.Contains("0:0:0")&&!s6.Contains("jperez,")&&s6.Contains("jperezoso")&&s6.Contains("Foo::bar"));
 var res=Salud.Resumen(new[]{"Launcher: 2.4.0"},new string('e',4000),string.Join("\n",Enumerable.Range(0,300).Select(i=>"linea "+i+" ``` ")));Es("cabe en Discord "+res.Length,res.Length<=1905&&res.EndsWith("```")&&res.Contains("linea 299")&&System.Text.RegularExpressions.Regex.Matches(res,"```").Count==2);
 foreach(int g in new[]{2,4,6,8,16,32,64})Console.Write(g+"GB:"+Mem.Max(g)+"/"+Mem.Id(g)+"  ");Console.WriteLine();
 return mal;}}
static class Mem{public static int Max(int ram){return Math.Max(Math.Min(3,Math.Max(2,ram-1)),Math.Min(24,ram-3));}public static int Id(int ram){return ram<=4?2:ram<=6?3:ram<=10?4:6;}}

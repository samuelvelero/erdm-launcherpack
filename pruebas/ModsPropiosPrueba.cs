using System;using System.IO;using System.IO.Compression;using System.Linq;using System.Collections.Generic;using Rincon;
static class T{
 static int mal;static void Es(string q,bool b){Console.WriteLine((b?"ok   ":"MAL  ")+q);if(!b)mal++;}
 static void Jar(string f,string id,string dep){Directory.CreateDirectory(Path.GetDirectoryName(f));using(var z=ZipFile.Open(f,ZipArchiveMode.Create))using(var w=new StreamWriter(z.CreateEntry("fabric.mod.json").Open()))w.Write("{\"id\":\""+id+"\",\"name\":\""+id.ToUpper()+"\",\"version\":\"1\",\"depends\":{\"minecraft\":"+dep+"}}");}
 static int Main(){
  foreach(var c in new[]{"26.3|~26.3|1","26.3|~26.2|0","26.3|>=26.2 <27|1","26.3|26.3.x|1","26.3|~26.3-|1","26.3|>=26.3 <26.4-|1","26.3|<=26.2|0","26.4.1|~26.3|0","26.3|^26.1|1","26.3|*|1","26.3|26.2|0","26.3|=26.3|1","26.3|>=26.3-rc.3|1"}){var p=c.Split('|');Es(p[0]+" "+p[1],ModsPropios.Cumple(p[0],p[1])==(p[2]=="1"));}
  string mc="/tmp/rincon-prueba/mc",d="/tmp/rincon-prueba/datos",m=mc+"/mods/";foreach(var x in new[]{mc,d})if(Directory.Exists(x))Directory.Delete(x,true);Directory.CreateDirectory(d);
  Jar(m+"sodium-1.jar","sodium","\"~26.2\"");Jar(m+"viejo-26.2.jar","viejo","\"~26.2\"");Jar(m+"zoom.jar.disabled","zoom","\"*\"");
  Jar(m+"minimapa.jar","minimapa","\">=26.1\"");Jar(m+"solo262.jar","solo","\"~26.2\"");Jar(m+"conupdate.jar","upd","\"~26.2\"");Jar(m+"otrosodium.jar","sodium","\"*\"");Jar(m+"apagado.jar.disabled","apa","\"*\"");File.WriteAllText(m+"notas.txt","hola");
  Directory.CreateDirectory(m+".index");File.WriteAllText(m+".index/minimapa.pw.toml","filename = 'minimapa.jar'\n");File.WriteAllText(m+".index/sodium.pw.toml","filename = 'sodium-1.jar'\n");
  File.WriteAllText(mc+"/packwiz.json","{\"cachedFiles\":{\"mods/sodium.pw.toml\":{\"cachedLocation\":\"mods/sodium-1.jar\"},\"mods/zoom.pw.toml\":{\"cachedLocation\":\"mods/zoom.jar\"}}}");
  var p1=new ModsPropios(mc,d,new[]{"viejo-26.2.jar"},Console.WriteLine);
  p1.Apartar();Es("apartado",p1.HayApartados);
  Directory.Delete(mc+"/mods",true);File.Delete(mc+"/packwiz.json"); // lo que hace la lógica
  // fallo a mitad: vuelve lo suyo aunque no haya pack, y otra vuelta
  p1.Devolver();Es("vuelve tras fallo",File.Exists(m+"minimapa.jar")&&!p1.HayApartados);
  p1.Apartar();Directory.Delete(mc+"/mods",true);
  Jar(m+"sodium-2.jar","sodium","\"~26.3\"");Jar(m+"zoom.jar","zoom","\"*\"");
  File.WriteAllText(mc+"/packwiz.json","{\"cachedFiles\":{\"mods/sodium.pw.toml\":{\"cachedLocation\":\"mods/sodium-2.jar\"},\"mods/zoom.pw.toml\":{\"cachedLocation\":\"mods/zoom.jar\"}}}");
  p1.Devolver();
  ModsPropios.Buscador b=(h,v)=>{Jar("/tmp/rincon-prueba/n"+h.Substring(0,6)+v+".jar","upd","\"~26.3\"");return null;};
  byte[] nuevo;Jar("/tmp/rincon-prueba/datos/n.jar","upd","\"~26.3\"");nuevo=File.ReadAllBytes("/tmp/rincon-prueba/datos/n.jar");
  string hu;using(var s=System.Security.Cryptography.SHA512.Create())hu=string.Concat(s.ComputeHash(File.ReadAllBytes(m+"conupdate.jar")).Select(x=>x.ToString("x2")));
  b=(h,v)=>h==hu?new KeyValuePair<string,byte[]>("conupdate-26.3.jar",nuevo):(KeyValuePair<string,byte[]>?)null;
  var a=p1.Revisar("26.3",b);a.ForEach(Console.WriteLine);
  Es("minimapa activo",File.Exists(m+"minimapa.jar"));Es("ficha Prism",File.Exists(m+".index/minimapa.pw.toml")&&!File.Exists(m+".index/sodium.pw.toml"));
  Es("notas",File.Exists(m+"notas.txt"));Es("viejo del pack no vuelve",!File.Exists(m+"viejo-26.2.jar"));Es("sodium viejo no vuelve",!File.Exists(m+"sodium-1.jar"));
  Es("incompatible en pausa",File.Exists(m+"solo262.jar.disabled")&&!File.Exists(m+"solo262.jar"));Es("duplicado en pausa",File.Exists(m+"otrosodium.jar.disabled"));
  Es("actualizado y viejo guardado",File.Exists(m+"conupdate-26.3.jar")&&!File.Exists(m+"conupdate.jar")&&File.Exists(d+"/tus-mods-anteriores/conupdate.jar"));
  Es("apagado por él sigue",File.Exists(m+"apagado.jar.disabled"));Es("del pack apagado sigue",File.Exists(m+"zoom.jar.disabled")&&!File.Exists(m+"zoom.jar"));
  Es("sin avisos repetidos",p1.Revisar("26.3",b).Count==0);
  var v2=p1.Revisar("26.2",b);v2.ForEach(Console.WriteLine);Es("vuelve cuando sirve",File.Exists(m+"solo262.jar"));Es("apagado por él sigue 2",File.Exists(m+"apagado.jar.disabled"));
  Es("quedan 0 en aparte",!p1.HayApartados);
  return mal;}}

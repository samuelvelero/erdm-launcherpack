using System;using System.IO;using System.Linq;using System.Net;using System.Text;using System.Collections.Generic;using Rincon;
namespace Rincon{class Rutas{public static void Escribir(string r,string t){File.WriteAllText(r,t);}public static string Leer(string r){return File.Exists(r)?File.ReadAllText(r).Trim():"";}}}
static class K{static int mal;static void Es(string q,bool b){Console.WriteLine((b?"ok   ":"MAL  ")+q);if(!b)mal++;}
static int Main(){string d="/tmp/pm/k";if(Directory.Exists(d))Directory.Delete(d,true);Directory.CreateDirectory(d);string id="0123456789abcdef0123456789abcdef";
Action<string,string> cta=(tok,url)=>File.WriteAllText(d+"/accounts.json","{\"formatVersion\":3,\"accounts\":[{\"type\":\"MSA\",\"active\":true,\"ygg\":{\"token\":\""+tok+"\"},\"profile\":{\"id\":\""+id+"\",\"name\":\"Uno\",\"skin\":{\"url\":\""+url+"\",\"variant\":\"SLIM\",\"data\":\"QUJD\"}}}]}");
string auth=null,tipo=null;byte[] cuerpo=null;var h=new HttpListener();h.Prefixes.Add("http://127.0.0.1:8791/");h.Start();
new System.Threading.Thread(()=>{while(true){var c=h.GetContext();int s=200;byte[] o=Encoding.UTF8.GetBytes("{}");
 if(c.Request.Url.AbsolutePath=="/minecraft/profile/skins"){auth=c.Request.Headers["Authorization"];tipo=c.Request.ContentType;var m=new MemoryStream();c.Request.InputStream.CopyTo(m);cuerpo=m.ToArray();if(auth!="Bearer BUENA")s=auth=="Bearer ROTA"?400:401;}else s=404;
 c.Response.StatusCode=s;c.Response.OutputStream.Write(o,0,o.Length);c.Response.Close();}}){IsBackground=true}.Start();
Skins.Api="http://127.0.0.1:8791";var cu=new Cuentas(d);var k=new Skins(d,cu);
var png=new byte[900];new byte[]{0x89,(byte)'P',(byte)'N',(byte)'G',13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,64,0,0,0,64}.CopyTo(png,0);
Es("valida png",Skins.EsSkin(png)&&!Skins.EsSkin(new byte[900]));
cta("BUENA","http://t/a");Es("sube",k.Guardar(id,png,true,"http://t/a"));string t=Encoding.GetEncoding(28591).GetString(cuerpo);string corte=tipo.Split('=')[1];
Es("cuerpo",auth=="Bearer BUENA"&&t.Contains("name=\"variant\"\r\n\r\nslim\r\n--"+corte)&&t.EndsWith("\r\n--"+corte+"--\r\n")&&t.Contains("Content-Type: image/png\r\n\r\n"+Encoding.GetEncoding(28591).GetString(png)));
var l=k.Completar(cu.Lista());Es("muestra la nueva",(string)l[0]["piel"]==Convert.ToBase64String(png)&&!(bool)l[0]["skinPendiente"]&&!l[0].ContainsKey("skinUrl"));
cta("BUENA","http://t/b");l=k.Completar(cu.Lista());Es("Prism al dia",(string)l[0]["piel"]=="QUJD"&&!File.Exists(d+"/skins/"+id+".png"));
cta("VIEJA","http://t/b");Es("caducada queda en espera",!k.Guardar(id,png,false,"http://t/b")&&(bool)k.Completar(cu.Lista())[0]["skinPendiente"]&&k.Pendiente(id)==false);
cta("NUEVA2","http://t/b");Es("sigue",k.Pendiente(id)==false);cta("BUENA","http://t/b");Es("se aplica al renovar",k.Pendiente(id)==true&&k.Pendiente(id)==null);
cta("ROTA","http://t/b");bool x=false;try{k.Guardar(id,png,false,"");}catch(WebException){x=true;}Es("rechazada se olvida",x&&k.Pendiente(id)==null);
x=false;try{k.Guardar("../../x",png,false,"");}catch(ArgumentException){x=true;}Es("id raro",x);bool f;Es("no existe",Skins.Buscar("Nadie",out f)==null&&Skins.Buscar("a/b",out f)==null);
Es("vecino sin skin se apunta",k.DeVecino("Nadie")==null&&File.ReadAllText(d+"/skins/gente/nadie.txt")=="-"&&k.DeVecino("../x")==null);
string g=d+"/skins/gente/zoe.txt";File.WriteAllText(g,"slim|QUJD");var ve=k.DeVecino("Zoe");Es("vecino guardado",(string)ve["png"]=="QUJD"&&(bool)ve["fino"]);
File.SetLastWriteTimeUtc(g,DateTime.UtcNow.AddDays(-2));Skins.Api="http://127.0.0.1:1";Es("sin red vale la de ayer",(string)k.DeVecino("Zoe")["png"]=="QUJD");x=false;try{k.DeVecino("Nuevo");}catch(WebException){x=true;}Es("sin red y sin guardar avisa",x);
Es("sin llaves en disco",!Directory.GetFiles(d+"/skins").Any(q=>File.ReadAllText(q).Contains("BUENA")));Environment.Exit(mal);return mal;}}

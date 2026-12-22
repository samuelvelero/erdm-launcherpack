using System; using System.IO; using Rincon;
class V{ static int mal; static void C(string n,bool ok){ Console.WriteLine((ok?"ok   ":"MAL  ")+n); if(!ok) mal++; }
static int Main(string[] a){ byte[] b=File.ReadAllBytes(a[0]); C("exe real",Programas.EsValido(b));
 foreach(double f in new[]{0.0,0.0001,0.01,0.5,0.99}){ var c=new byte[(int)(b.Length*f)]; Array.Copy(b,c,c.Length); C("cortado al "+f*100+" %",!Programas.EsValido(c)); }
 C("html",!Programas.EsValido(System.Text.Encoding.ASCII.GetBytes("<html>"+new string('x',5000))));
 var m=new byte[5000]; m[0]=(byte)'M'; m[1]=(byte)'Z'; C("MZ con ceros (16 bits)",!Programas.EsValido(m));
 var z=new byte[5000]; for(int i=0;i<z.Length;i++) z[i]=255; z[0]=(byte)'M'; z[1]=(byte)'Z'; C("MZ con basura",!Programas.EsValido(z));
 C("nulo",!Programas.EsValido(null)); return mal; } }

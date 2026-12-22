using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Diagnostics;
using System.Windows.Forms;
using System.Security.Cryptography;
using System.Threading;
using System.Reflection;

[assembly: AssemblyTitle("扎啤医院模板 · 播放器")]
[assembly: AssemblyProduct("扎啤医院模板")]
[assembly: AssemblyVersion("1.0.0.0")]
internal static class Playback {
 static string Hash(byte[] b){
   using(var sha=SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(b)).Replace("-","").ToLowerInvariant();
 }
 static byte[] Block(BinaryReader r,long n){
   if(n<=0||n>600000000) throw new InvalidDataException("文件长度无效");
   var b=r.ReadBytes((int)n);
   if(b.Length!=n)throw new EndOfStreamException();
   return b;
 }
 static void Extract(byte[] b,string dir){
   using(var ms=new MemoryStream(b,false))
   using(var zip=new ZipArchive(ms,ZipArchiveMode.Read)){
    foreach(var entry in zip.Entries){
     if(String.IsNullOrEmpty(entry.Name)||entry.FullName.StartsWith("resources/",StringComparison.OrdinalIgnoreCase)) continue;
     var name=Path.GetFullPath(Path.Combine(dir,entry.FullName));
     if(!name.StartsWith(dir+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))throw new InvalidDataException("文件名无效");
     Directory.CreateDirectory(Path.GetDirectoryName(name));
     entry.ExtractToFile(name,false);
    }
   }
 }
 static void InstallApp(byte[] b,string dest){
  var allow=new System.Collections.Generic.HashSet<string>(new[]{"package.json","player.cjs","player-preload.cjs","player.html","player.js","core.js","render.js","archive.cjs","transport.js","NotoSansSC.ttf","OFL.txt"});
  Directory.CreateDirectory(dest);
  using(var ms=new MemoryStream(b,false))
  using(var r=new BinaryReader(ms)){
    while(ms.Position<ms.Length){
     var key=Encoding.UTF8.GetString(Block(r,r.ReadUInt32()));
     if(!allow.Remove(key))throw new InvalidDataException("播放组件无效");
     File.WriteAllBytes(Path.Combine(dest,key),Block(r,r.ReadUInt32()));
    }
  }
  if(allow.Count!=0)throw new InvalidDataException("播放组件不完整");
 }
 [STAThread]
 static int Main(string[] args){
  bool check=args.Length==1 && args[0]=="--verify";
  try{
   string self=Application.ExecutablePath;
   using(var f=File.OpenRead(self))
   using(var r=new BinaryReader(f)){
     f.Position=f.Length-16;
     long data=r.ReadInt64();
     if(Encoding.ASCII.GetString(r.ReadBytes(8))!="ZHPLEX01"||data<=0||data>f.Length-104)throw new InvalidDataException("文件未完整复制");
     f.Position=f.Length-data-16-80;
     long run=r.ReadInt64(),app=r.ReadInt64();
     string fingerprint=Encoding.ASCII.GetString(r.ReadBytes(64));
     f.Position=f.Length-data-16-80-run-app;
     var bin=Block(r,run);
     var files=Block(r,app);
     if(fingerprint!=Hash(Encoding.ASCII.GetBytes(Hash(bin)+Hash(files))))throw new InvalidDataException("播放运行时校验失败");
     string home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ZhaPi","Runtime");
     string root=Path.Combine(home,fingerprint.Substring(0,24));
     string exe=Path.Combine(root,"electron.exe");
     using(var m=new Mutex(false,"Local\\ZhaPiPlayer-"+fingerprint)){
       try{if(!m.WaitOne(TimeSpan.FromSeconds(120)))throw new IOException("正在准备播放运行时，请稍后再试");}catch(AbandonedMutexException){}
       try{
        if(!File.Exists(exe)||!File.Exists(Path.Combine(root,"resources","app","player.cjs"))){
         Directory.CreateDirectory(home);
         var tmp=Path.Combine(home,"unpack-"+Guid.NewGuid().ToString("N"));
         Directory.CreateDirectory(tmp);
         Extract(bin,tmp);
         InstallApp(files,Path.Combine(tmp,"resources","app"));
         if(Directory.Exists(root)) Directory.Move(root,Path.Combine(home,"old-"+Guid.NewGuid().ToString("N")));
         Directory.Move(tmp,root);
        }
       }finally{m.ReleaseMutex();}
     }
     var pi=new ProcessStartInfo(exe,"\"--zp-story="+self+"\""+(check?" --zp-verify":""));
     pi.WorkingDirectory=root;
     pi.UseShellExecute=false;
     pi.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
     pi.EnvironmentVariables.Remove("NODE_OPTIONS");
     var p=Process.Start(pi);
     if(check){p.WaitForExit();return p.ExitCode;}
   }
   return 0;
  }catch(Exception ex){
   if(!check)MessageBox.Show("无法打开作品。\r\n"+ex.Message,"扎啤医院模板",MessageBoxButtons.OK,MessageBoxIcon.Error);
   return 2;
  }
 }
}

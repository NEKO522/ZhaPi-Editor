using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("扎啤医院模板")]
[assembly: AssemblyProduct("扎啤医院模板")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]
internal static class Launcher {
 [STAThread]
 static int Main(string[] args) {
    bool check=args.Length==1 && args[0]=="--verify-studio";
    try {
       string home=Path.GetDirectoryName(Application.ExecutablePath);
       string folder=Path.Combine(home,"程序文件");
       string exe=Path.Combine(folder,"Studio.exe");
       if(!File.Exists(exe))throw new IOException("请保留启动程序旁的「程序文件」文件夹。");
       string arg=check?"--verify-studio":"";
       if(!check && args.Length>0){
          string file=Path.GetFullPath(args[0]),ext=Path.GetExtension(file).ToLowerInvariant();
          if((ext==".zhp"||ext==".zht")&&File.Exists(file))arg="\""+file+"\"";
       }
       var info=new ProcessStartInfo(exe,arg);
       info.WorkingDirectory=folder;info.UseShellExecute=false;
       info.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
       info.EnvironmentVariables.Remove("NODE_OPTIONS");
       using(var p=Process.Start(info)){if(check){p.WaitForExit();return p.ExitCode;}}
       return 0;
    } catch(Exception ex) {
       if(!check)MessageBox.Show("无法启动编辑器。\r\n"+ex.Message,"扎啤医院模板",MessageBoxButtons.OK,MessageBoxIcon.Error);
       return 2;
    }
 }
}

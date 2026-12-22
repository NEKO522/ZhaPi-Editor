using System;
using System.IO;
using System.IO.Pipes;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Security.Principal;
class StudioMCP {
 static readonly JavaScriptSerializer Json=new JavaScriptSerializer{MaxJsonLength=4194304,RecursionLimit=45};
 static readonly UTF8Encoding Enc=new UTF8Encoding(false);
 static void Exchange(string line){
  object id=null;
  try{
   var msg=Json.Deserialize<Dictionary<string,object>>(line);
   if(!msg.TryGetValue("id",out id))return;
   var name="ZhaPi-Studio-"+Regex.Replace(Environment.UserName,"[^a-zA-Z0-9]","_");
   using(var pipe=new NamedPipeClientStream(".",name,PipeDirection.InOut,PipeOptions.None,TokenImpersonationLevel.Identification)){
    pipe.Connect(3000);
    var b=Enc.GetBytes(line+"\n");
    pipe.Write(b,0,b.Length);pipe.Flush();
    var r=new StreamReader(pipe,Enc);
    var result=r.ReadLine();
    if(String.IsNullOrEmpty(result))throw new IOException();
    Console.WriteLine(result);
   }
  }catch(Exception){
   Console.WriteLine(Json.Serialize(new{jsonrpc="2.0",id=id,error=new{code=-32002,message="请先打开扎啤医院模板并在助手设置中开启外部连接，或检查 JSON 参数。"}}));
  }
 }
 static void Main(string[] args){
  Console.InputEncoding=Enc;Console.OutputEncoding=Enc;
  if(args.Length>=2&&args[0]=="--ask"){
   var text=args.Length>=3?String.Join(" ",args,2,args.Length-2):Console.ReadLine();
   Exchange(Json.Serialize(new{jsonrpc="2.0",id=1,method="tools/call",@params=new{name="assistant.propose",arguments=new{provider=args[1],prompt=text}}}));
   return;
  }
  for(string line;(line=Console.ReadLine())!=null;)if(line.Trim().Length>0)Exchange(line);
 }
}

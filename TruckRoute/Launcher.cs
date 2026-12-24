using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using Path = System.IO.Path;

[assembly: AssemblyTitle("TruckRoute GPS")]
[assembly: AssemblyProduct("TruckRoute GPS")]
[assembly: AssemblyVersion("2.1.0.0")]

public class Pair { public string url; public string[] rows; }
public class EventData {
 public string kind, state, message;
 public int port, count;
 public bool telemetry, routes;
 public Pair[] links;
}

class TruckRoute {
 static readonly string Root=AppDomain.CurrentDomain.BaseDirectory;
 readonly Window w;
 readonly JavaScriptSerializer json=new JavaScriptSerializer();
 Process child;
 string lastError="";
 bool closing,ready,setup,basic,extra,failed;
 Pair[] links=new Pair[0];
 int selected;
 Button B(string id){return (Button)w.FindName(id);}
 TextBlock T(string id){return (TextBlock)w.FindName(id);}

 TruckRoute(){
  using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream("Launcher.xaml"))
   w=(Window)XamlReader.Load(s);
  B("Next").Click+=(s,e)=>{selected=(selected+1)%links.Length;ShowCode();};
  B("Copy").Click+=(s,e)=>{
   try{Clipboard.SetText(links[selected].url);B("Copy").Content="Copiado";}
   catch(Exception ex){Notice(ex.Message);}
  };
  B("Setup").Click+=(s,e)=>{
   if(GameOpen()){Notice("Feche o jogo antes de configurar os plugins.");return;}
   if(MessageBox.Show(w,"Adicionar os componentes ausentes de telemetria e rotas à pasta de plugins do ETS2? O leitor ETS2LA é específico para 1.62 e também oferece controles que o TruckRoute não utiliza. Nenhuma DLL existente será substituída.",
     "Configurar GPS",MessageBoxButton.YesNo,MessageBoxImage.Question)!=MessageBoxResult.Yes)return;
   setup=true;Buttons();T("Detail").Text="Preparando os plugins. Aguarde…";
   try{child.StandardInput.WriteLine("setup");}catch(Exception ex){setup=false;Fail(ex.Message);}
  };
  w.Closing+=(s,e)=>{
   if(setup){e.Cancel=true;Notice("Aguarde a conclusão da configuração.");return;}
   closing=true;
  };
  w.Closed+=(s,e)=>Stop();
 }
 void Notice(string msg){MessageBox.Show(w,msg,"TruckRoute GPS",MessageBoxButton.OK,MessageBoxImage.Information);}
 static bool GameOpen(){
  var games=Process.GetProcessesByName("eurotrucks2");
  foreach(var p in games)p.Dispose();
  return games.Length!=0;
 }
 void Buttons(){
  B("Setup").IsEnabled=ready&&!setup;
  B("Setup").Visibility=ready&&(!basic||!extra)?Visibility.Visible:Visibility.Collapsed;
 }
 void Instructions(){
  T("Detail").Text=basic&&extra?"Mantenha esta janela aberta ou minimizada enquanto joga.":"Há componentes ausentes. Feche o jogo e use Configurar GPS.";
 }
 void Signal(string status,bool online){
  T("Status").Text=status;
  ((Ellipse)w.FindName("Lamp")).Fill=online?Brushes.MediumSpringGreen:Brushes.Orange;
 }
 void Fail(string message){
  failed=true;ready=false;setup=false;Buttons();
  Signal("GPS interrompido",false);
  T("Detail").Text=message;T("Detail").ToolTip=message;
  links=new Pair[0];ShowCode();
  T("QrHint").Text="Feche e abra o TruckRoute após corrigir o problema.";
 }
 void ShowCode(){
  Image image=(Image)w.FindName("Qr");
  image.Source=null;
  B("Next").IsEnabled=links.Length>1;
  B("Next").FontSize=links.Length>0&&new Uri(links[selected].url).Host.Length>13?11:13;
  B("Copy").IsEnabled=links.Length>0;
  B("Copy").Content="Copiar link";
  if(links.Length==0){
   T("QrHint").Text="Sem rede local. Conecte o PC à rede do celular.";
   B("Next").Content="Sem rede";return;
  }
  T("QrHint").Text="";
  Pair pair=links[selected];
  B("Next").Content=new Uri(pair.url).Host+(links.Length>1?"  ›":"");
  int n=pair.rows.Length,size=n+8;
  image.Width=image.Height=size*(225/size);
  var pixels=new byte[size*size];
  for(int i=0;i<pixels.Length;i++)pixels[i]=255;
  for(int y=0;y<n;y++)for(int x=0;x<n;x++)
   if(pair.rows[y][x]=='1')pixels[(y+4)*size+x+4]=0;
  var bitmap=BitmapSource.Create(size,size,96,96,PixelFormats.Gray8,null,pixels,size);
  bitmap.Freeze();image.Source=bitmap;
 }
 void Receive(string line){
  if(closing||failed||!line.StartsWith("@TR "))return;
  var data=json.Deserialize<EventData>(line.Substring(4));
  switch(data.kind){
   case "network": links=data.links;selected=0;ShowCode();break;
   case "ready":
    ready=true;
    basic=data.telemetry;extra=data.routes;Buttons();
    Instructions();
    break;
   case "clients":
    T("Devices").Text=data.count==0?"Nenhum dispositivo":data.count==1?"1 dispositivo conectado":data.count+" dispositivos conectados";
    T("Devices").Foreground=data.count>0?Brushes.Aquamarine:Brushes.LightSteelBlue;break;
   case "setup":
    setup=false;basic=data.telemetry;extra=data.routes;Buttons();T("Detail").Text=data.message;break;
   case "signal":
    if(failed||setup)break;
    if(basic&&extra)Instructions();
    switch(data.state){
     case "idle":Signal("Aguardando o jogo",false);break;
     case "paused":Signal("Jogo pausado",true);break;
     case "ready":Signal("Rota do jogo conectada",true);break;
     case "partial":Signal("Rota aproximada",true);break;
     case "absent":
      Signal("Telemetria básica",true);
      if(basic&&extra)T("Detail").Text="Sem traçado do jogo. O GPS estima a rota do frete, mas não recebe as paradas marcadas.";
      break;
     case "invalid":Signal("Verifique o mapa local",false);break;
     default:Signal("Telemetria conectada",true);break;
    }
    break;
   case "error":Fail(data.message);break;
  }
 }
 static string Node(){
  var installed=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),@"nodejs\node.exe");
  return File.Exists(installed)?installed:"node.exe";
 }
 void Start(){
  if(!File.Exists(Path.Combine(Root,"server.js"))){Fail("Extraia a pasta completa. O executável deve permanecer junto de server.js.");return;}
  try{
   var psi=new ProcessStartInfo(Node(),"server.js --desktop"){
    WorkingDirectory=Root,UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,
    RedirectStandardInput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8
   };
   psi.EnvironmentVariables.Remove("TR_TEST");
   psi.EnvironmentVariables["PORT"]="8462";
   child=new Process{StartInfo=psi,EnableRaisingEvents=true};
   child.OutputDataReceived+=(s,e)=>{
    if(e.Data!=null&&!closing)w.Dispatcher.BeginInvoke(new Action(()=>Receive(e.Data)));
   };
   child.ErrorDataReceived+=(s,e)=>{
    if(e.Data!=null&&(lastError.Length==0||e.Data.StartsWith("Error: ")))lastError=e.Data;
   };
   child.Exited+=(s,e)=>{
    if(!closing)w.Dispatcher.BeginInvoke(new Action(()=>{
     if(closing||failed)return;
     child.WaitForExit();
     Fail(string.IsNullOrEmpty(lastError)?"O servidor foi encerrado. Abra o TruckRoute novamente.":lastError);
    }));
   };
   child.Start();child.BeginOutputReadLine();child.BeginErrorReadLine();
  }catch(Exception ex){Fail("Verifique a instalação do Node.js 22 ou 24. "+ex.Message);}
 }
 void Stop(){
  if(child==null)return;
  try{
   if(!child.HasExited){
    try{child.StandardInput.WriteLine("quit");child.StandardInput.Close();}catch(IOException){}
    if(!child.WaitForExit(3500))child.Kill();
   }
  }catch(InvalidOperationException){}
  finally{child.Dispose();}
 }
 [STAThread]
 static void Main(string[] args){
  using(var wake=new EventWaitHandle(false,EventResetMode.AutoReset,@"Local\TruckRoute_GPS_Show"))
  using(var mutex=new Mutex(false,@"Local\TruckRoute_GPS")){
   bool first;
   try{first=mutex.WaitOne(0);}catch(AbandonedMutexException){first=true;}
   if(!first){wake.Set();return;}
   try{
    var app=new Application();
    var ui=new TruckRoute();
    var registered=ThreadPool.RegisterWaitForSingleObject(wake,(a,b)=>ui.w.Dispatcher.BeginInvoke(new Action(()=>{
     if(ui.w.WindowState==WindowState.Minimized)ui.w.WindowState=WindowState.Normal;
     ui.w.Activate();
    })),null,-1,false);
    ui.w.ContentRendered+=(s,e)=>{if(ui.child==null&&!ui.failed)ui.Start();};
    app.Run(ui.w);
    registered.Unregister(null);
   }catch(Exception ex){MessageBox.Show(ex.GetBaseException().Message,"TruckRoute GPS");}
   finally{mutex.ReleaseMutex();}
  }
 }
}

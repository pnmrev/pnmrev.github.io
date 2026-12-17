// FoodScanner 0.3.3
const fm=FileManager.local(), path=fm.joinPath(fm.documentsDirectory(),"foodscanner-data.json");
let db=fm.fileExists(path)?JSON.parse(fm.readString(path)):{products:{},meals:[],queue:[]};
function save(){fm.writeString(path,JSON.stringify(db))}
async function ask(title,fields){let a=new Alert();a.title=title;for(let f of fields)a.addTextField(f[0],String(f[1]??""));a.addAction("OK");a.addCancelAction("Отмена");if(await a.presentAlert()<0)return null;return fields.map((_,i)=>a.textFieldValue(i))}
async function request(url,body){let r=new Request(url);r.timeoutInterval=20;if(body){r.method="POST";r.headers={"Content-Type":"application/json"};r.body=JSON.stringify(body)}return await r.loadJSON()}
async function sync(){if(!Keychain.contains("fs_url")||!Keychain.contains("fs_key"))return;while(db.queue.length){let r=await request(Keychain.get("fs_url"),{key:Keychain.get("fs_key"),meal:db.queue[0]});if(!r.ok)throw Error("Ошибка синхронизации");db.queue.shift();save()}}
async function add(raw){let m=raw.match(/(?:\(01\)|^01)(\d{14})/);let code=m?m[1]:raw.trim();let p=db.products[code]||{};if(!p.name&&/^\d{8,14}$/.test(code)){try{let r=await request("https://world.openfoodfacts.org/api/v2/product/"+code+".json");let n=r.product?.nutriments||{};p={name:r.product?.product_name_ru||r.product?.product_name||"",kcal:n["energy-kcal_100g"],protein:n.proteins_100g,fat:n.fat_100g,carbs:n.carbohydrates_100g}}catch(e){}}
let v=await ask("Продукт", [["Название",p.name],["ккал / 100 г",p.kcal],["Белки",p.protein],["Жиры",p.fat],["Углеводы",p.carbs],["Вес порции, г","100"],["Срок годности",""]]);if(!v)return;let nums=v.slice(1,6).map(x=>Number(x.replace(",",".")));if(!v[0].trim()||v.slice(1,6).some(x=>!x.trim())||nums.some(x=>!Number.isFinite(x)||x<0)||nums[4]<=0)throw Error("Проверь числа и название");let [kcal,protein,fat,carbs,grams]=nums;p={name:v[0],kcal,protein,fat,carbs};if(code)db.products[code]=p;let meal={id:UUID.string(),date:new Date().toISOString(),code,name:p.name,grams,expiry:v[6],kcal:kcal*grams/100,protein:protein*grams/100,fat:fat*grams/100,carbs:carbs*grams/100};db.meals.push(meal);db.queue.push(meal);save();try{await sync()}catch(e){};let a=new Alert();a.title=meal.name;a.message=meal.kcal.toFixed(1)+" ккал. В очереди: "+db.queue.length;a.addAction("OK");await a.presentAlert()}

async function dashboard(){
 const today=db.meals.filter(m=>new Date(m.date).toDateString()===new Date().toDateString());
 const total=k=>today.reduce((s,m)=>s+Number(m[k]||0),0).toFixed(0);
 const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
 const w=new WebView();
 await w.loadHTML(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>
 :root{color-scheme:light dark}body{font:17px -apple-system,sans-serif;margin:24px;background:Canvas;color:CanvasText}h1{font-size:30px;letter-spacing:-1px;margin:12px 0}small{color:GrayText}button{font:inherit;width:100%;padding:16px;border:1px solid GrayText;border-radius:12px;background:Canvas;color:CanvasText;text-align:left;margin:5px 0}button.primary{background:#176b52;color:white;border:0;font-weight:600}section{border:1px solid GrayText;border-radius:14px;padding:18px;margin:18px 0}strong{font-size:34px}p{margin:8px 0}.entry{padding:12px 0;border-bottom:1px solid #8884}</style>
 <small>FOOD SCANNER / 0.3.3</small><h1>Дневник питания</h1><section><small>Сегодня</small><p><strong>${total("kcal")}</strong> ккал</p><small>Б ${total("protein")} г · Ж ${total("fat")} г · У ${total("carbs")} г</small></section>
 <button class="primary" onclick="go('scan')">Сканировать штрихкод →</button><button onclick="go('photo')">Камера · фото этикетки</button><button onclick="go('manual')">Добавить вручную</button><button onclick="go('settings')">Настройки Google Sheets</button><button onclick="go('sync')">Синхронизация · ${db.queue.length} в очереди</button><h2>История</h2>${db.meals.slice(-30).reverse().map(m=>'<div class="entry">'+esc(m.name)+'<br><small>'+esc(m.grams)+' г · '+Number(m.kcal).toFixed(0)+' ккал · '+esc(new Date(m.date).toLocaleDateString())+'</small></div>').join("")||"<small>Пока нет записей</small>"}<script>function go(x){location.href="foodscanner://"+x}</script>`);
 let action="";
 w.shouldAllowRequest=req=>{
 const url=req.url;
 if(url.startsWith("foodscanner://")){
 action=url.slice("foodscanner://".length).replace(/\/$/,"");
 if(action==="scan"){Safari.open("shortcuts://run-shortcut?name="+encodeURIComponent("FoodScanner Scan"));action="";}
 else {w.evaluateJavaScript("document.body.insertAdjacentHTML('afterbegin','<p>Закройте экран крестиком для продолжения.</p>'); true").catch(()=>{});}
 return false;
 }
 return true;
 };
 await w.present(true);
 if(!action)return;
 if(action==="scan"){Safari.open("shortcuts://run-shortcut?name="+encodeURIComponent("FoodScanner Scan"));return}
 if(action==="photo"){let photo=await Photos.fromCamera();if(photo){let dir=fm.joinPath(fm.documentsDirectory(),"FoodScannerPhotos");if(!fm.fileExists(dir))fm.createDirectory(dir);fm.writeImage(fm.joinPath(dir,UUID.string()+".jpg"),photo);await add("")}}
 if(action==="manual"){let v=await ask("Штрихкод",[["Код (можно пустой)",""]]);if(v)await add(v[0])}
 if(action==="settings"){let v=await ask("Google Apps Script",[["URL",Keychain.contains("fs_url")?Keychain.get("fs_url"):""],["Секретный ключ",""]]);if(v&&v[0].startsWith("https://script.google.com/")&&v[1]){Keychain.set("fs_url",v[0]);Keychain.set("fs_key",v[1])}}
 if(action==="sync")await sync();
}
async function updateApp(){let r=new Request("https://raw.githubusercontent.com/pnmrev/pnmrev.github.io/main/FoodScanner/Scriptable/FoodScanner.js");r.timeoutInterval=20;let source=await r.loadString();if(!source.startsWith("// FoodScanner "))throw Error("Некорректный файл обновления");let a=new Alert();a.title="Обновление FoodScanner";a.message=source.split("\n")[0]+" — установить из GitHub?";a.addAction("Установить");a.addCancelAction("Отмена");if(await a.presentAlert()<0)return;let cloud=FileManager.iCloud();let target=cloud.joinPath(cloud.documentsDirectory(),"FoodScanner.js");if(!cloud.fileExists(target)){cloud=FileManager.local();target=cloud.joinPath(cloud.documentsDirectory(),"FoodScanner.js")}cloud.writeString(target,source);let b=new Alert();b.title="Обновление сохранено";b.message="Запусти FoodScanner заново.";b.addAction("OK");await b.presentAlert()}
async function menu(){while(true){let a=new Alert();a.title="Food Scanner";let today=db.meals.filter(m=>new Date(m.date).toDateString()===new Date().toDateString());a.message="Сегодня: "+today.reduce((s,m)=>s+m.kcal,0).toFixed(0)+" ккал · записей "+today.length;a.addAction("Сканировать штрихкод");a.addAction("Камера — фото этикетки");a.addAction("Добавить вручную");a.addAction("Дневник и история");a.addAction("Настройки Google Sheets");a.addAction("Синхронизация");a.addAction("Обновить приложение");a.addCancelAction("Закрыть");let i=await a.presentSheet();if(i<0)return;if(i===0){Safari.open("shortcuts://run-shortcut?name="+encodeURIComponent("FoodScanner Scan"));return}if(i===1){let photo=await Photos.fromCamera();if(photo){let dir=fm.joinPath(fm.documentsDirectory(),"FoodScannerPhotos");if(!fm.fileExists(dir))fm.createDirectory(dir);fm.writeImage(fm.joinPath(dir,UUID.string()+".jpg"),photo);await add("")}}if(i===2){let v=await ask("Штрихкод",[["Код (можно пустой)",""]]);if(v)await add(v[0])}if(i===3)await dashboard();if(i===4){let v=await ask("Google Apps Script",[["URL",Keychain.contains("fs_url")?Keychain.get("fs_url"):""],["Секретный ключ",""]]);if(v&&v[0].startsWith("https://script.google.com/")&&v[1]){Keychain.set("fs_url",v[0]);Keychain.set("fs_key",v[1])}}if(i===6){await updateApp();return}if(i===5){await sync();let b=new Alert();b.title="Очередь: "+db.queue.length;b.addAction("OK");await b.presentAlert()}}}
try{let raw=args.shortcutParameter;if(typeof raw==="string"&&raw.trim())await add(raw);else await menu()}catch(e){let a=new Alert();a.title="Ошибка";a.message=String(e);a.addAction("OK");await a.presentAlert()}Script.complete();

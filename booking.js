const el = id => document.getElementById(id);
let current = null;
let worker = null;
const storageKey = "hwajeong-current-booking";
if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) {
  worker = navigator.serviceWorker.register("./sw.js").then(() => navigator.serviceWorker.ready);
  worker.catch(() => {});
}
function showResult(record) {
  current = record;
  el("number").textContent = String(record.ticket).padStart(3,"0") + "번";
  document.querySelector(".card").hidden = true;
  el("result").hidden = false;
  el("pushNotice").textContent = record.subscribed ? "크롬 알림이 등록되었습니다." : "";
  el("enablePush").hidden = !!record.subscribed;
}
function save(record) {
  try { localStorage.setItem(storageKey,JSON.stringify(record)); } catch {}
}
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
  if (saved && Date.now() - saved.created < 12*60*60*1000) showResult(saved);
} catch {}
el("booking").addEventListener("submit", async event => {
  event.preventDefault();
  const name = el("name").value.trim();
  const phone = el("phone").value.replace(/[^0-9]/g,"");
  const notice = el("notice");
  notice.textContent = "";
  if (!name || !/^01[016789][0-9]{7,8}$/.test(phone)) {
    notice.textContent = "이름과 휴대전화 번호를 확인해 주세요."; return;
  }
  const button = el("submit");
  button.disabled = true; button.textContent = "예약 중…";
  try {
    const code = crypto.randomUUID().replaceAll("-","");
    const res = await fetch(BOOKING_CONFIG.url + "/rest/v1/rpc/submit_reservation",{
      method:"POST",headers:{"Content-Type":"application/json",apikey:BOOKING_CONFIG.key},
      body:JSON.stringify({p_name:name,p_phone:phone,p_reservation_code:code})
    });
    if (!res.ok) throw Error();
    const data = await res.json();
    if (!data.ticket_number) throw Error();
    const record = {code,ticket:data.ticket_number,created:Date.now(),subscribed:false};
    save(record); showResult(record); el("booking").reset();
  } catch {
    notice.textContent = "예약 결과를 확인하지 못했습니다. 다시 접수하기 전에 현장 관리자에게 확인해 주세요.";
  } finally { button.disabled = false; button.textContent = "예약하기"; }
});
function decodeKey(s) {
  const raw = atob(s.replaceAll("-","+").replaceAll("_","/"));
  return Uint8Array.from(raw,c => c.charCodeAt(0));
}
el("enablePush").addEventListener("click", async () => {
  const notice = el("pushNotice"), button = el("enablePush");
  if (!current || !worker) {
    notice.textContent = "이 브라우저는 알림을 지원하지 않습니다. 크롬에서 열어 주세요."; return;
  }
  button.disabled = true;
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      notice.textContent = "알림이 허용되지 않았습니다. 크롬의 사이트 설정에서 알림을 허용해 주세요."; return;
    }
    notice.textContent = "알림 등록 중…";
    const reg = await worker;
    const endpoint = BOOKING_CONFIG.url + "/functions/v1/reservation-push";
    const post = body => fetch(endpoint,{method:"POST",headers:{
      "Content-Type":"application/json",apikey:BOOKING_CONFIG.key
    },body:JSON.stringify(body)});
    const keyRes = await post({action:"key"});
    if (!keyRes.ok) throw Error();
    const {publicKey} = await keyRes.json();
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({
      userVisibleOnly:true,applicationServerKey:decodeKey(publicKey)
    });
    const res = await post({action:"subscribe",code:current.code,subscription:sub.toJSON()});
    if (!res.ok) throw Error();
    current.subscribed = true; save(current);
    notice.textContent = "크롬 알림이 등록되었습니다."; button.hidden = true;
  } catch {
    notice.textContent = "알림을 등록하지 못했습니다. 인터넷과 크롬 알림 설정을 확인하고 다시 눌러 주세요.";
  } finally { button.disabled = false; }
});
el("again").addEventListener("click", () => {
  current = null;
  try { localStorage.removeItem(storageKey); } catch {}
  el("result").hidden = true; document.querySelector(".card").hidden = false;
  el("notice").textContent = ""; el("name").focus();
});

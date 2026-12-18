const el = id => document.getElementById(id);
const endpoint = BOOKING_CONFIG.url + "/functions/v1/reservation-push";
let subscription = null;
let attempt = null;
let worker = null;
if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) {
  worker = navigator.serviceWorker.register("./sw.js").then(() => navigator.serviceWorker.ready);
  worker.catch(() => {});
}
function decodeKey(s) {
  return Uint8Array.from(atob(s.replaceAll("-","+").replaceAll("_","/")),c => c.charCodeAt(0));
}
async function post(body) {
  const res = await fetch(endpoint,{method:"POST",headers:{
    "Content-Type":"application/json",apikey:BOOKING_CONFIG.key
  },body:JSON.stringify(body)});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(data.error || "서버 요청에 실패했습니다.");
  return data;
}
function ready(sub) {
  subscription = sub.toJSON();
  el("booking").hidden = false;
  el("enablePush").hidden = true;
  el("pushNotice").textContent = "크롬 알림이 준비되었습니다. 예약 정보를 입력해 주세요.";
}
async function initialize() {
  if (!worker) {
    el("enablePush").disabled = true;
    el("pushNotice").textContent = "이 브라우저는 알림을 지원하지 않습니다. 크롬에서 열어 주세요.";
    return;
  }
  try {
    const reg = await worker;
    const sub = await reg.pushManager.getSubscription();
    if (Notification.permission === "granted" && sub) ready(sub);
  } catch {}
}
el("enablePush").addEventListener("click",async () => {
  const button = el("enablePush"), notice = el("pushNotice");
  if (!worker) return;
  button.disabled = true;
  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      notice.textContent = "예약하려면 크롬의 사이트 설정에서 알림을 허용해 주세요.";
      return;
    }
    notice.textContent = "크롬 알림 준비 중…";
    const reg = await worker;
    const {publicKey} = await post({action:"key"});
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({
      userVisibleOnly:true,applicationServerKey:decodeKey(publicKey)
    });
    ready(sub);
  } catch {
    notice.textContent = "알림을 준비하지 못했습니다. 인터넷과 크롬 알림 설정을 확인해 주세요.";
  } finally { button.disabled = false; }
});
el("booking").addEventListener("submit",async event => {
  event.preventDefault();
  const name = el("name").value.trim();
  const phone = el("phone").value.replace(/[^0-9]/g,"");
  const notice = el("notice");
  notice.textContent = "";
  if (!subscription || Notification.permission !== "granted") {
    el("booking").hidden = true; el("enablePush").hidden = false; subscription = null;
    el("pushNotice").textContent = "크롬 알림을 다시 허용해 주세요."; return;
  }
  if (!name || !/^01[016789][0-9]{7,8}$/.test(phone)) {
    notice.textContent = "이름과 휴대폰 번호를 확인해 주세요."; return;
  }
  if (!el("pushConsent").checked) {
    notice.textContent = "알람 발송 동의에 체크해 주세요."; return;
  }
  const button = el("submit");
  button.disabled = true; button.textContent = "예약 중…";
  try {
    if (!attempt || attempt.name !== name || attempt.phone !== phone)
      attempt = {name,phone,code:crypto.randomUUID().replaceAll("-","")};
    const data = await post({action:"book",name,phone,code:attempt.code,subscription,pushConsent:true});
    if (!data.ticket_number) throw Error("예약 번호를 확인하지 못했습니다.");
    el("number").textContent = String(data.ticket_number).padStart(3,"0") + "번";
    document.querySelector(".card").hidden = true;
    el("result").hidden = false;
    el("booking").reset(); attempt = null;
  } catch (e) {
    notice.textContent = (e.message || "예약을 확인하지 못했습니다.") + " 같은 정보로 다시 시도해 주세요.";
  } finally { button.disabled = false; button.textContent = "예약하기"; }
});
el("again").addEventListener("click",() => {
  el("result").hidden = true; document.querySelector(".card").hidden = false;
  el("notice").textContent = "";
  if (Notification.permission !== "granted") {
    subscription = null; el("booking").hidden = true; el("enablePush").hidden = false;
    el("pushNotice").textContent = "크롬 알림을 다시 허용해 주세요.";
  }
});
initialize();



const el = id => document.getElementById(id);
const endpoint = BOOKING_CONFIG.url + "/functions/v1/reservation-push";
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const installed = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let subscription = null;
let attempt = null;
let worker = null;
let pushRegistration = null;
let applicationKey = null;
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
  el("pushNotice").textContent = "브라우저 알림이 준비되었습니다. 예약 정보를 입력해 주세요.";
}
async function initialize() {
  if (isIOS && !installed) {
    el("enablePush").hidden = true;
    el("pushNotice").textContent = "아이폰·아이패드에서는 공유 → 홈 화면에 추가를 누른 뒤 홈 화면의 아이콘으로 열어 주세요.";
    return;
  }
  if (!worker) {
    el("enablePush").disabled = true;
    el("pushNotice").textContent = isIOS && !installed
      ? "아이폰·아이패드에서는 공유 → 홈 화면에 추가를 누른 뒤 홈 화면의 아이콘으로 열어 주세요."
      : "이 브라우저는 웹 알림을 지원하지 않습니다. 알림을 지원하는 브라우저에서 열어 주세요.";
    return;
  }
  try {
    const reg = await worker;
    const sub = await reg.pushManager.getSubscription();
    if (Notification.permission === "granted" && sub) ready(sub);
    else {
      const {publicKey} = await post({action:"key"});
      pushRegistration = reg;
      applicationKey = decodeKey(publicKey);
      el("enablePush").disabled = false;
    }
  } catch {
    el("enablePush").disabled = false;
    el("enablePush").textContent = "알림 준비 다시 시도";
    el("pushNotice").textContent = "인터넷 연결을 확인하고 다시 시도해 주세요.";
  }
}
el("enablePush").addEventListener("click",async () => {
  const button = el("enablePush"), notice = el("pushNotice");
  if (!worker) return;
  if (!pushRegistration || !applicationKey) {
    button.disabled = true;
    await initialize();
    return;
  }
  if (Notification.permission === "denied") {
    notice.textContent = "예약하려면 브라우저의 사이트 설정에서 알림을 허용해 주세요.";
    return;
  }
  button.disabled = true;
  try {
    const pendingSubscription = pushRegistration.pushManager.subscribe({
      userVisibleOnly:true,applicationServerKey:applicationKey
    });
    notice.textContent = "브라우저 알림 준비 중…";
    const sub = await pendingSubscription;
    ready(sub);
  } catch {
    notice.textContent = "알림을 준비하지 못했습니다. 인터넷과 브라우저 알림 허용 설정을 확인해 주세요.";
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
    el("pushNotice").textContent = "브라우저 알림을 다시 허용해 주세요.";
    await initialize(); return;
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
    el("pushNotice").textContent = "브라우저 알림을 다시 허용해 주세요.";
    initialize();
  }
});
initialize();



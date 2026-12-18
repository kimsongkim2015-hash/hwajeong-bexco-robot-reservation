const $ = id => document.getElementById(id);
let password = "";
let smsConfigured = false;
async function api(action, id) {
  const res = await fetch(BOOKING_CONFIG.url + "/functions/v1/reservations-admin", {
    method: "POST",
    headers: {"Content-Type":"application/json", apikey:BOOKING_CONFIG.key},
    body: JSON.stringify({password, action, id})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(data.error || "요청을 처리하지 못했습니다.");
  return data;
}
function element(tag, cls, value) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (value !== undefined) node.textContent = value;
  return node;
}
function openMessageDraft(item) {
  const phone = String(item.phone).replace(/[^0-9]/g,"");
  const body = `안녕하세요 벡스코 화정초등학교입니다 예약시간이 되었습니다 번호는 ${String(item.ticket_number).padStart(3,"0")}번입니다 이 문자를 보여주면 체험 가능합니다 감사합니다`;
  const dialog = element("dialog","card");
  dialog.style.cssText = "max-width:min(92%,480px);border-radius:16px;color:#17233b";
  dialog.append(element("h2","","호출 문자 작성"),element("p","",phone),element("p","",body));
  const actions = element("div","actions");
  const open = element("a","secondary","문자 앱 열기");
  open.style.cssText = "padding:12px;border-radius:10px;text-decoration:none;font-weight:700";
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  open.href = ios ? `sms:${phone}` : `sms:${phone}?body=${encodeURIComponent(body)}`;
  const copy = element("button","secondary","번호와 문구 복사");
  const feedback = element("p","small","");
  copy.addEventListener("click",async () => {
    try { await navigator.clipboard.writeText(phone + String.fromCharCode(10) + body); feedback.textContent = "복사했습니다."; }
    catch { feedback.textContent = "복사할 수 없습니다. 위 번호와 문구를 선택해 복사해 주세요."; }
  });
  const close = element("button","secondary","닫기");
  close.addEventListener("click",() => dialog.close());
  dialog.addEventListener("close",() => dialog.remove(),{once:true});
  actions.append(open,copy,close);
  dialog.append(actions,element("p","small","문자 앱에서 내용을 확인하고 보내기를 눌러 주세요."),feedback);
  document.body.append(dialog);
  dialog.showModal();
}
function render(items) {
  const list = $("list");
  list.replaceChildren();
  if (!items.length) { list.append(element("p","","아직 예약이 없습니다.")); return; }
  for (const item of items) {
    const row = element("div","row");
    row.append(element("strong","",String(item.ticket_number).padStart(3,"0")));
    const details = element("div","details");
    details.append(element("div","",item.name),element("div","small",item.phone));
    row.append(details);
    if (item.sms_status === "sent") row.append(element("span","small","발송 요청 완료"));
    else if (item.sms_status === "sending") row.append(element("span","small","발송 확인 중"));
    else if (item.status !== "pending") row.append(element("span","small","처리 완료"));
    else {
      const call = element("button","secondary",smsConfigured ? "호출 · 문자 보내기" : "호출 · 문자 작성");
      call.addEventListener("click", async () => {
        if (!smsConfigured) { openMessageDraft(item); return; }
        call.disabled = true;
        $("adminNotice").textContent = "문자 발송 요청 중…";
        try {
          await api("send_sms",item.id);
          $("adminNotice").textContent = "문자 발송 요청이 접수되었습니다.";
          await refresh();
        } catch (e) {
          $("adminNotice").textContent = e.message;
          call.disabled = false;
        }
      });
      row.append(call);
    }
    list.append(row);
  }
}
async function refresh() {
  const data = await api("list");
  smsConfigured = !!data.smsConfigured;
  render(data.reservations || []);
  if (!smsConfigured) $("adminNotice").textContent = "자동 발송 설정 전에는 문자 앱으로 호출할 수 있습니다.";
  return smsConfigured;
}
$("login").addEventListener("submit", async event => {
  event.preventDefault();
  password = $("password").value;
  $("loginButton").disabled = true;
  $("loginNotice").textContent = "";
  try {
    await refresh();
    $("loginCard").hidden = true;
    $("panel").hidden = false;
    $("password").value = "";
    const url = new URL("./index.html",location.href).href;
    $("shareLink").href = url;
    try { drawShareQr($("qr"),url); }
    catch { $("qr").textContent = "QR을 표시할 수 없습니다. 아래 링크를 공유해 주세요."; }
  } catch (e) {
    password = "";
    $("loginNotice").textContent = e.message;
  } finally { $("loginButton").disabled = false; }
});
$("refresh").addEventListener("click", async () => {
  try { const configured = await refresh(); if (configured) $("adminNotice").textContent = "목록을 새로 불러왔습니다."; }
  catch (e) { $("adminNotice").textContent = e.message; }
});
$("logout").addEventListener("click", () => {
  password = "";
  $("list").replaceChildren(); $("qr").replaceChildren();
  $("panel").hidden = true; $("loginCard").hidden = false;
  $("password").focus();
});


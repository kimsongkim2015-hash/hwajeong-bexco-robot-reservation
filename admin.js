const $ = id => document.getElementById(id);
let password = "";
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
      const call = element("button","secondary","호출 · 문자 보내기");
      call.addEventListener("click", async () => {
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
  render(data.reservations || []);
  if (!data.smsConfigured) $("adminNotice").textContent = "문자 서비스 인증과 발신번호 설정이 필요합니다.";
  return data.smsConfigured;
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

const $ = id => document.getElementById(id);
let password = "";
async function api(action,id) {
  const res = await fetch(BOOKING_CONFIG.url + "/functions/v1/reservations-admin",{
    method:"POST",headers:{"Content-Type":"application/json",apikey:BOOKING_CONFIG.key},
    body:JSON.stringify({password,action,id})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(data.error || "요청을 처리하지 못했습니다.");
  return data;
}
function element(tag,cls,value) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (value !== undefined) n.textContent = value;
  return n;
}
function render(items) {
  const list = $("list"); list.replaceChildren();
  if (!items.length) { list.append(element("p","","아직 예약이 없습니다.")); return; }
  for (const item of items) {
    const row = element("div","row");
    row.append(element("strong","",String(item.ticket_number).padStart(3,"0")));
    const details = element("div","details");
    details.append(element("div","",item.name),element("div","small",item.phone));
    row.append(details);
    if (item.status !== "pending") row.append(element("span","small","처리 완료"));
    else if (item.push_status === "sent") row.append(element("span","small","알림 요청 완료"));
    else if (item.push_status === "sending") row.append(element("span","small","알림 확인 중"));
    else if (item.push_status === "unsubscribed" || item.push_status === "expired")
      row.append(element("span","small","크롬 알림 허용 필요"));
    else {
      const call = element("button","secondary","호출 · 크롬 알림");
      call.addEventListener("click",async () => {
        call.disabled = true; $("adminNotice").textContent = "알림 전송 중…";
        try {
          await api("send_push",item.id);
          await refresh(); $("adminNotice").textContent = "크롬 알림 전송을 요청했습니다.";
        } catch (e) { $("adminNotice").textContent = e.message; call.disabled = false; }
      });
      row.append(call);
    }
    list.append(row);
  }
}
async function refresh() { const data = await api("list"); render(data.reservations || []); }
$("login").addEventListener("submit",async e => {
  e.preventDefault(); password = $("password").value;
  $("loginButton").disabled = true; $("loginNotice").textContent = "";
  try {
    await refresh(); $("loginCard").hidden = true; $("panel").hidden = false; $("password").value = "";
    const url = new URL("./index.html",location.href).href;
    $("shareLink").href = url;
    try { drawShareQr($("qr"),url); } catch { $("qr").textContent = "아래 링크를 공유해 주세요."; }
  } catch (err) { password = ""; $("loginNotice").textContent = err.message; }
  finally { $("loginButton").disabled = false; }
});
$("refresh").addEventListener("click",async () => {
  try { await refresh(); $("adminNotice").textContent = "목록을 새로 불러왔습니다."; }
  catch (e) { $("adminNotice").textContent = e.message; }
});
$("logout").addEventListener("click",() => {
  password = ""; $("list").replaceChildren(); $("qr").replaceChildren();
  $("panel").hidden = true; $("loginCard").hidden = false; $("password").focus();
});

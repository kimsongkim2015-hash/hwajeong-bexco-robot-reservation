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
function actionButton(row,label,action,item) {
  const button = element("button","secondary",label);
  button.addEventListener("click",async () => {
    for (const b of row.querySelectorAll("button")) b.disabled = true;
    $("adminNotice").textContent = "처리 중…";
    try {
      const result = await api(action,item.id);
      await refresh();
      $("adminNotice").textContent = action === "remove_finished" ? "예약을 삭제했습니다." :
        result.notified === false ? "예약을 취소하고 삭제했습니다. 등록된 알림이 없어 알림은 보내지 못했습니다." :
        "알림 전송이 접수되어 예약을 삭제했습니다.";
    } catch (e) {
      try { await refresh(); } catch {}
      $("adminNotice").textContent = e.message;
      for (const b of row.querySelectorAll("button")) b.disabled = false;
    }
  });
  row.append(button);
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
    if (item.push_status === "sent") {
      row.append(element("span","small","알림 요청 완료"));
      actionButton(row,"목록에서 제거","remove_finished",item);
    }
    else if (item.push_status === "sending") row.append(element("span","small","알림 확인 중"));
    else if (item.status === "cancelled") {
      row.append(element("span","small","취소됨"));
      if (item.push_status === "failed" || item.push_status === "pending") actionButton(row,"취소 알림 재시도","cancel_push",item);
      else if (item.push_status === "expired" || item.push_status === "unsubscribed") actionButton(row,"목록에서 제거","remove_finished",item);
    }
    else if (item.status !== "pending") row.append(element("span","small","처리 완료"));
    else {
      if (item.push_status === "unsubscribed" || item.push_status === "expired")
      row.append(element("span","small","브라우저 알림 허용 필요"));
      else actionButton(row,"알림 보내기","send_push",item);
      actionButton(row,"취소","cancel_push",item);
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


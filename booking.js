const el = id => document.getElementById(id);
el("booking").addEventListener("submit", async event => {
  event.preventDefault();
  const name = el("name").value.trim();
  const phone = el("phone").value.replace(/[^0-9]/g, "");
  const notice = el("notice");
  notice.textContent = "";
  if (!name || !/^01[016789][0-9]{7,8}$/.test(phone)) {
    notice.textContent = "이름과 휴대전화 번호를 확인해 주세요.";
    return;
  }
  const button = el("submit");
  button.disabled = true;
  button.textContent = "예약 중…";
  try {
    const code = crypto.randomUUID().replaceAll("-", "");
    const res = await fetch(BOOKING_CONFIG.url + "/rest/v1/rpc/submit_reservation", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: BOOKING_CONFIG.key },
      body: JSON.stringify({p_name: name, p_phone: phone, p_reservation_code: code})
    });
    if (!res.ok) throw Error();
    const data = await res.json();
    if (!data.ticket_number) throw Error();
    el("number").textContent = String(data.ticket_number).padStart(3, "0") + "번";
    document.querySelector(".card").hidden = true;
    el("result").hidden = false;
    el("booking").reset();
  } catch {
    notice.textContent = "예약 결과를 확인하지 못했습니다. 다시 접수하기 전에 현장 관리자에게 확인해 주세요.";
  } finally {
    button.disabled = false;
    button.textContent = "예약하기";
  }
});
el("again").addEventListener("click", () => {
  el("result").hidden = true;
  document.querySelector(".card").hidden = false;
  el("notice").textContent = "";
  el("name").focus();
});

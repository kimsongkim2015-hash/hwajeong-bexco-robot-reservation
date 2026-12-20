const super$=id=>document.getElementById(id);
let superToken=sessionStorage.getItem("superAdminToken")||"";
async function superApi(action,extra={}) {
 const res=await fetch(BOOKING_CONFIG.url+"/functions/v1/super-admin",{
  method:"POST",headers:{"Content-Type":"application/json",apikey:BOOKING_CONFIG.key},
  body:JSON.stringify({action,token:superToken,...extra})
 });
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw Error(data.error||"최고 관리자 요청에 실패했습니다.");
 return data;
}
function superEl(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
function superTable(headers,rows){const table=superEl("table");table.className="super-table";const thead=superEl("thead"),tr=superEl("tr");headers.forEach(h=>tr.append(superEl("th",h)));thead.append(tr);table.append(thead);const body=superEl("tbody");rows.forEach(cells=>{const row=superEl("tr");cells.forEach(cell=>row.append(cell instanceof Node?cell:superEl("td",String(cell??""))));body.append(row);});table.append(body);return table;}
async function superRefresh(){
 const data=await superApi("list");
 const rooms=(data.rooms||[]).map(room=>{
  const action=superEl("button",room.is_active?"방 비활성화":"비활성");
  action.className="secondary";action.disabled=!room.is_active;
  action.addEventListener("click",async()=>{if(!confirm("이 방을 비활성화할까요? 기존 기록은 삭제되지 않습니다."))return;try{await superApi("delete_room",{id:room.id});await superRefresh();super$ ("superNotice").textContent="방을 비활성화했습니다.";}catch(e){super$("superNotice").textContent=e.message;}});
  const status=superEl("td",room.is_active?"운영 중":"비활성");
  return [superEl("td",room.name),status,actionCell(action)];
 });
 super$("superRooms").replaceChildren(rooms.length?superTable(["방 이름","상태","관리"],rooms):superEl("p","등록된 방이 없습니다."));
 const reservations=(data.reservations||[]).map(item=>{
  const status=superEl("td",item.status==="cancelled"?"취소됨":item.status||"확인 필요");
  const action=superEl("button","예약 취소");action.className="secondary";action.disabled=item.status==="cancelled";
  action.addEventListener("click",async()=>{if(!confirm("이 예약을 취소할까요?"))return;try{await superApi("cancel_reservation",{id:item.id});await superRefresh();super$("superNotice").textContent="예약을 취소했습니다.";}catch(e){super$("superNotice").textContent=e.message;}});
  return [superEl("td",String(item.ticket_number??"-")),superEl("td",item.name||"-"),status,superEl("td",new Date(item.created_at).toLocaleString("ko-KR")),actionCell(action)];
 });
 super$("superReservations").replaceChildren(reservations.length?superTable(["번호","이름","상태","접수 시각","관리"],reservations):superEl("p","예약이 없습니다."));
}
function actionCell(button){const td=superEl("td");td.append(button);return td;}
super$("showSuper").addEventListener("click",()=>{super$("superLoginCard").hidden=!super$("superLoginCard").hidden;super$("superLoginNotice").textContent="";});
super$("superLogin").addEventListener("submit",async e=>{
 e.preventDefault();const button=super$("superLoginButton");button.disabled=true;super$("superLoginNotice").textContent="로그인 확인 중…";
 try{const data=await superApi("login",{name:"슈퍼",password:super$("superPassword").value});superToken=data.token;sessionStorage.setItem("superAdminToken",superToken);super$("superPassword").value="";await superRefresh();super$("superLoginCard").hidden=true;super$("superPanel").hidden=false;super$("superNotice").textContent="최고 관리자 로그인 완료";}
 catch(err){superToken="";super$("superLoginNotice").textContent=err.message;}
 finally{button.disabled=false;}
});
super$("superRefresh").addEventListener("click",async()=>{try{await superRefresh();super$("superNotice").textContent="목록을 새로고침했습니다.";}catch(e){super$("superNotice").textContent=e.message;}});
super$("superLogout").addEventListener("click",async()=>{try{await superApi("logout");}catch{}superToken="";sessionStorage.removeItem("superAdminToken");super$("superPanel").hidden=true;super$("superLoginCard").hidden=false;super$("superLoginNotice").textContent="로그아웃했습니다.";});
super$("superChangePassword").addEventListener("click",async()=>{const password=prompt("새 비밀번호를 입력하세요. 12자 이상이어야 합니다.");if(password===null)return;try{await superApi("change_password",{password});superToken="";sessionStorage.removeItem("superAdminToken");super$("superPanel").hidden=true;super$("superLoginNotice").textContent="비밀번호를 변경했습니다. 새 비밀번호로 다시 로그인하세요.";}catch(e){super$("superNotice").textContent=e.message;}});
if(superToken){superRefresh().then(()=>{super$("superPanel").hidden=false;super$("superLoginCard").hidden=true;}).catch(()=>{superToken="";sessionStorage.removeItem("superAdminToken");});}

(function(){
  function wireBattery(){
    var el = document.getElementById("batterySaverToggle");
    if(!el) return;
    try{
      var locked = localStorage.getItem("greenSquareBatterySaver")==="1";
      el.checked = locked;
      if(locked && window.SefinehClock) window.SefinehClock.lockBattery(true);
    }catch(e){}
    el.addEventListener("change", function(){
      var on = !!el.checked;
      try{ localStorage.setItem("greenSquareBatterySaver", on?"1":"0"); }catch(e){}
      if(window.SefinehClock) window.SefinehClock.lockBattery(on);
      if(!on && window.SefinehClock) window.SefinehClock.setQuality("balanced");
    });
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", wireBattery);
  else wireBattery();
})();

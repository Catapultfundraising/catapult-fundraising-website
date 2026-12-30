/** Launch is a private application surface, not a marketing analytics destination. */
export const isLaunchPrivacyPath = (path: string) => path === "/campaign-platform-preview" || path.startsWith("/campaign-platform-preview/");
/** Literal, parser-time script: must precede every marketing provider bootstrap. */
export const LAUNCH_PRIVACY_BOOTSTRAP = `(function(){
  function launch(path){return path==="/campaign-platform-preview"||path.indexOf("/campaign-platform-preview/")===0;}
  function target(value){try{var u=new URL(String(value),window.location.href);return u.origin===window.location.origin&&launch(u.pathname)?u:null;}catch(e){return null;}}
  if(launch(window.location.pathname)){
    var replace=window.history.replaceState;
    function intake(){
      var params=new URLSearchParams(window.location.hash.slice(1));
      if(window.location.pathname==="/campaign-platform-preview/account"){
        var purpose=params.has("verify")?"verify":params.has("reset")?"reset":null;
        if(purpose){
          var accountToken=params.get(purpose);
          if(accountToken)window.__catapultLaunchAccount={purpose:purpose,token:accountToken};
          replace.call(window.history,null,"",window.location.pathname+window.location.search);
          window.dispatchEvent(new Event("catapult-launch-account"));
          return;
        }
      }
      var token=params.get("invite");
      if(!token)return;
      window.__catapultLaunchInvite=token;
      replace.call(window.history,null,"",window.location.pathname+window.location.search);
      window.dispatchEvent(new Event("catapult-launch-invite"));
    }
    intake();
    window.addEventListener("hashchange",intake);
    window.addEventListener("popstate",intake);
    ["pushState","replaceState"].forEach(function(name){
      var native=window.history[name];
      window.history[name]=function(){var result=native.apply(this,arguments);intake();return result;};
    });
    return;
  }
  // A marketing document may already contain third-party code. Never reuse it for Launch.
  ["pushState","replaceState"].forEach(function(name){
    var native=window.history[name];
    window.history[name]=function(state,title,url){
      var u=url==null?null:target(url);
      if(u&&!launch(window.location.pathname)){window.location.assign(u.href);return;}
      return native.apply(this,arguments);
    };
  });
  document.addEventListener("click",function(event){
    var a=event.target&&event.target.closest?event.target.closest("a[href]"):null;
    if(!a||a.target==="_blank"||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button)return;
    var u=target(a.href);
    if(u&&!launch(window.location.pathname)){event.preventDefault();event.stopImmediatePropagation();window.location.assign(u.href);}
  },true);
})();`;

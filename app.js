/* MyImus mobile web app. Runs in local demo mode until Supabase is configured. */
const CONFIG = window.MYIMUS_SUPABASE_CONFIG || {url:"", anonKey:""};
const hasSupabase = Boolean(CONFIG.url && CONFIG.anonKey && window.supabase &&
  !CONFIG.url.includes("YOUR_PROJECT") && !CONFIG.anonKey.includes("YOUR_"));
const sb = hasSupabase ? window.supabase.createClient(CONFIG.url, CONFIG.anonKey, {
  auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:true,
    storage:window.localStorage, flowType:"pkce" }
}) : null;
const $=s=>document.querySelector(s);
const state={page:"home",user:null,mode:"login",authBusy:false,authReady:false,theme:localStorage.getItem("myimus-theme")||"light",posts:[],people:[],messages:[],notifications:[],activeChat:null,activePost:null,comments:{},selectedSticker:"",profile:{bio:"Making connections, one moment at a time. ☀️",username:"",avatar_url:"",cover_url:""},stories:[],thoughts:[]};
const demoUser={id:"demo-user",name:"MyImus Demo Member",email:"demo@myimus.local",user_metadata:{display_name:"MyImus Demo Member"}};
const starterPosts=[
{id:"p1",name:"Mika Santos",initial:"M",time:"12 min ago",text:"A little reminder to slow down, enjoy the sunshine, and appreciate the people around you. ☀️",likes:12,liked:false},
{id:"p2",name:"Alex Rivera",initial:"A",time:"1 hour ago",text:"Excited to meet new people here. What are you all up to today?",likes:8,liked:false}
];
const starterPeople=[{id:"u1",name:"Mika Santos",initial:"M",mutual:8,status:"none"},{id:"u2",name:"Alex Rivera",initial:"A",mutual:4,status:"none"},{id:"u3",name:"Jamie Cruz",initial:"J",mutual:12,status:"none"},{id:"u4",name:"Sam Reyes",initial:"S",mutual:3,status:"none"}];
function escapeHTML(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2500);}
function currentName(){return state.user?.user_metadata?.display_name||state.user?.name||state.user?.email?.split("@")[0]||"MyImus Member";}
function initials(name){return name.split(/\s+/).map(x=>x[0]).join("").slice(0,2).toUpperCase();}
function applyTheme(){document.body.classList.toggle("dark",state.theme==="dark");document.querySelector('meta[name="theme-color"]').content=state.theme==="dark"?"#211b17":"#fff3e8";}
function setPage(page){state.page=page;document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===page));render();$("#main").focus({preventScroll:true});}
function mediaMarkup(url,type,liveUrl=""){if(!url)return "";const media=type==="video"?`<video src="${escapeHTML(url)}" controls playsinline preload="metadata"></video>`:`<img src="${escapeHTML(url)}" alt="Post attachment" loading="lazy">`;return `<div class="post-media">${media}${liveUrl?`<span class="live-badge">◉ LIVE PHOTO</span><video src="${escapeHTML(liveUrl)}" controls playsinline preload="none"></video>`:""}</div>`;}
function avatarMarkup(name,url,extra=""){return url?`<img class="avatar ${extra}" src="${escapeHTML(url)}" alt="${escapeHTML(name)}" loading="lazy">`:`<div class="avatar ${extra}">${escapeHTML(initials(name))}</div>`;}
function postCard(p){return `<article class="card"><div class="post-head">${avatarMarkup(p.name,p.avatar_url)}<div class="grow"><div class="name">${escapeHTML(p.name)}</div><div class="subline">${escapeHTML(p.time||"Recently")}</div></div><span class="pill">COMMUNITY</span></div><p class="post-copy">${escapeHTML(p.text||"")}</p>${mediaMarkup(p.media_url,p.media_type,p.live_photo_url)}<div class="post-actions"><button class="action-button ${p.liked?"liked":""}" data-like="${p.id}">${p.liked?"♥":"♡"} ${p.likes||0} Likes</button><button class="action-button" data-comment="${p.id}">◯ Comment${p.comment_count?` · ${p.comment_count}`:""}</button><button class="action-button" data-share="${p.id}">↗ Share</button></div></article>`;}
function composer(){return `<div class="card composer">${avatarMarkup(currentName(),state.profile.avatar_url)}<button class="composer-prompt" data-action="new-post">Share something with your friends...</button><button class="composer-plus" data-action="new-post" aria-label="Create post">＋</button></div>`;}
function storiesStrip(){return `<div class="section-heading"><h2>Stories</h2><button class="text-button" data-action="new-story">＋ Add story</button></div><div class="stories-strip"><button class="story-tile add-story" data-action="new-story"><span class="story-ring">＋</span><small>Your story</small></button>${state.stories.filter(st=>!st.expires_at||new Date(st.expires_at).getTime()>Date.now()).map(st=>`<button class="story-tile" data-story="${st.id}"><span class="story-ring">${st.media_type==="video"?"▶":"✦"}</span><small>${escapeHTML(st.name)}</small></button>`).join("")}</div>`;}
function thoughtsPanel(){return `<div class="section-heading"><h2>Thoughts</h2><button class="text-button" data-action="new-thought">＋ Share</button></div>${state.thoughts.filter(t=>!t.expires_at||new Date(t.expires_at).getTime()>Date.now()).slice(0,8).map(t=>`<div class="card thought-card"><div class="post-head">${avatarMarkup(t.name,t.avatar_url)}<div class="grow"><div class="name">${escapeHTML(t.name)}</div><div class="subline">${escapeHTML(t.time||"Just now")} · Thought</div></div></div><p class="post-copy">${escapeHTML(t.content)}</p></div>`).join("")||`<div class="card empty-state">No thoughts yet. Share a quick update!</div>`}`}
function homePage(){return `${storiesStrip()}${composer()}<div class="thought-composer card"><span>💭</span><button class="composer-prompt" data-action="new-thought">What's on your mind?</button></div>${thoughtsPanel()}<div class="section-heading"><h2>Your community</h2><span class="pill">LATEST UPDATES</span></div>${state.posts.map(postCard).join("")||`<div class="card empty-state">No posts yet. Be the first to share something!</div>`}`;}
function peoplePage(){return `<div class="section-heading"><h2>Find your people</h2><span class="pill">${state.people.length} SUGGESTED</span></div><input class="search-input" id="people-search" placeholder="Search people..." aria-label="Search people">${state.people.map(p=>`<div class="card person-row" data-person-row="${p.id}"><div class="avatar">${escapeHTML(p.initial)}</div><div class="grow"><div class="name">${escapeHTML(p.name)}</div><div class="subline">${p.mutual} mutual connections</div></div><div class="person-actions">${p.status==="sent"?`<span class="pill">REQUESTED</span>`:p.status==="friends"?`<span class="pill">CONNECTED</span>`:`<button class="primary-button" data-add="${p.id}">＋ Add</button>`}</div></div>`).join("")}`;}
function messagesPage(){return `<div class="section-heading"><h2>Messages</h2><span class="pill">PRIVATE CHATS</span></div>${state.messages.length?state.messages.map(m=>`<button class="card chat-row" style="width:100%;text-align:left" data-chat="${m.id}"><div class="avatar">${escapeHTML(m.initial)}</div><div class="grow"><div class="name">${escapeHTML(m.name)}</div><div class="subline">${escapeHTML(m.last||"Say hello!")}</div></div><span class="subline">›</span></button>`).join(""):`<div class="card empty-state"><div class="empty-icon">▤</div><strong>Your chats will live here.</strong><p>Connect with someone and start a conversation.</p><button class="primary-button" data-page="people">Find people</button></div>`}`;}
function profilePage(){const pr=state.profile;const cover=pr.cover_url?`style="background-image:url('${escapeHTML(pr.cover_url)}')"`:"";return `<div class="card profile-card"><div class="profile-cover" ${cover}></div><div class="profile-head">${avatarMarkup(currentName(),pr.avatar_url,"profile-avatar")}</div><div class="profile-info"><h2 style="margin:8px 0 2px">${escapeHTML(currentName())}</h2>${pr.username?`<div class="subline">@${escapeHTML(pr.username)}</div>`:""}<div class="subline">${escapeHTML(state.user?.email||"Demo account")}</div><p class="muted">${escapeHTML(pr.bio||"")}</p><div class="profile-stats"><div><strong>${state.posts.filter(p=>p.mine).length}</strong><span>Posts</span></div><div><strong>${state.people.filter(p=>p.status==="friends").length}</strong><span>Connections</span></div></div><button class="secondary-button" data-action="edit-profile">Edit profile</button></div></div><div class="section-heading"><h2>Your posts</h2></div>${state.posts.filter(p=>p.mine).map(postCard).join("")||`<div class="card empty-state">Your posts will appear here.</div>`}<div class="card"><div class="settings-row"><strong>Appearance</strong><label style="margin:0"><input class="switch" type="checkbox" id="theme-switch" ${state.theme==="dark"?"checked":""}> Dark mode</label></div><div class="settings-row"><strong>Account</strong><button class="text-button" data-action="auth">${state.user?"Log out":"Log in"}</button></div><div class="settings-row"><strong>About MyImus</strong><span class="muted">Version 1.3.0</span></div></div>`;}
function notificationsPage(){return `<div class="section-heading"><h2>Notifications</h2><span class="pill">YOUR UPDATES</span></div>${state.notifications.length?state.notifications.map(n=>`<div class="card person-row"><div class="avatar">✦</div><div class="grow"><div class="name">${escapeHTML(n.title)}</div><div class="subline">${escapeHTML(n.body)}</div></div></div>`).join(""):`<div class="card empty-state"><div class="empty-icon">♧</div><strong>You're all caught up.</strong><p>Friend requests and activity updates will show up here.</p></div>`}`;}
function render(){applyTheme();const pages={home:homePage,people:peoplePage,messages:messagesPage,profile:profilePage,notifications:notificationsPage};$("#page-content").innerHTML=(pages[state.page]||homePage)();$("#notification-dot").style.display=state.notifications.length?"block":"none";}
function openAuth(mode="login") {
  state.mode=mode;
  const signup=mode==="signup";
  $("#auth-title").textContent=signup?"Create your account":"Log in";
  $("#auth-subtitle").textContent=signup?"Join your MyImus community.":"Pick up where you left off.";
  $("#auth-submit").textContent=signup?"Create account":"Log in";
  $("#name-field").classList.toggle("hidden",!signup);
  $("#auth-name").required=signup;
  $("#auth-password").autocomplete=signup?"new-password":"current-password";
  $("#auth-password").minLength=8;
  $("#auth-switch-copy").textContent=signup?"Already have an account?":"New to MyImus?";
  $("#auth-switch").textContent=signup?"Log in":"Create an account";
  $("#auth-error").textContent="";
  $("#auth-mode-note").textContent=hasSupabase?"Your account is secured by Supabase Authentication.":"Local demo mode only: accounts are not created or shared online.";
  $("#auth-submit").disabled=false;
  if(!$("#auth-dialog").open) $("#auth-dialog").showModal();
}
function setAuthBusy(busy) {
  state.authBusy=busy;
  $("#auth-submit").disabled=busy;
  $("#auth-submit").textContent=busy?"Please wait…":(state.mode==="signup"?"Create account":"Log in");
}
function authErrorMessage(error) {
  const message=error?.message||"Authentication failed. Please try again.";
  if(/invalid login credentials/i.test(message)) return "Email or password is incorrect.";
  if(/email not confirmed/i.test(message)) return "Please confirm your email before logging in.";
  if(/user already registered/i.test(message)) return "An account already exists for this email. Try logging in.";
  if(/password should be at least/i.test(message)) return "Choose a longer password.";
  return message;
}
async function handleAuth(e) {
  e.preventDefault();
  if(state.authBusy) return;
  const email=$("#auth-email").value.trim().toLowerCase();
  const password=$("#auth-password").value;
  const name=$("#auth-name").value.trim();
  const signup=state.mode==="signup";
  $("#auth-error").textContent="";
  if(!email||!password) { $("#auth-error").textContent="Enter your email address and password."; return; }
  if(password.length<8) { $("#auth-error").textContent="Your password must contain at least 8 characters."; return; }
  if(signup&&name.length<2) { $("#auth-error").textContent="Enter a display name with at least 2 characters."; return; }
  setAuthBusy(true);
  try {
    if(sb) {
      if(signup) {
        const redirectTo=window.location.origin+window.location.pathname;
        const {data,error}=await sb.auth.signUp({email,password,options:{data:{display_name:name},emailRedirectTo:redirectTo}});
        if(error) throw error;
        if(!data.session) {
          $("#auth-dialog").close();
          toast("Account created. Check your email for the confirmation link before logging in.");
          openAuth("login");
          return;
        }
        state.user=data.user;
        await Promise.all([refreshFeed(),loadProfile(),loadStoriesAndThoughts()]).catch(error=>console.warn("Account data refresh failed:",error));
        $("#auth-dialog").close();
        render();
        toast("Welcome to MyImus!");
      } else {
        const {data,error}=await sb.auth.signInWithPassword({email,password});
        if(error) throw error;
        state.user=data.user;
        await Promise.all([refreshFeed(),loadProfile(),loadStoriesAndThoughts()]).catch(error=>console.warn("Account data refresh failed:",error));
        $("#auth-dialog").close();
        render();
        toast("You're logged in.");
      }
    } else {
      // Local-only demo identity. This does not create a real online account.
      state.user={id:"demo-"+Date.now(),email,name:signup?name:email.split("@")[0],user_metadata:{display_name:signup?name:email.split("@")[0]}};
      $("#auth-dialog").close();
      render();
      toast("Demo session started. Connect Supabase for real accounts.");
    }
  } catch(error) {
    $("#auth-error").textContent=authErrorMessage(error);
  } finally {
    setAuthBusy(false);
  }
}
async function signOut() {
  if(state.authBusy) return;
  if(sb) {
    try {
      const {error}=await sb.auth.signOut({scope:"local"});
      if(error) throw error;
    } catch(error) { toast("Could not log out: "+authErrorMessage(error)); return; }
  }
  state.user=null;
  render();
  toast("You have been logged out.");
  openAuth("login");
}
function safeFileName(name){return String(name||"upload").replace(/[^a-zA-Z0-9._-]/g,"_").slice(-90)||"upload";}
async function uploadMedia(file,folder){if(!file)return null;if(file.size>50*1024*1024)throw new Error("Each media file must be 50 MB or smaller.");if(!/^image\//.test(file.type)&&!/^video\//.test(file.type))throw new Error("Choose an image or video file.");if(!sb||!state.user||state.user.id.startsWith("demo-"))return {url:URL.createObjectURL(file),type:file.type.startsWith("video/")?"video":"image",local:true};const ext=safeFileName(file.name).split(".").pop()||"bin";const path=`${state.user.id}/${folder}/${crypto.randomUUID()}.${ext}`;const {error}=await sb.storage.from("myimus-media").upload(path,file,{upsert:false,contentType:file.type||undefined,cacheControl:"3600"});if(error)throw error;const {data}=sb.storage.from("myimus-media").getPublicUrl(path);return {url:data.publicUrl,type:file.type.startsWith("video/")?"video":"image",path};}
function setPreview(container,mainFile,motionFile){const el=$(container);if(!el)return;el.innerHTML="";for(const [file,label] of [[mainFile,"Attachment"],[motionFile,"Live Photo motion"]]){if(!file)continue;const url=URL.createObjectURL(file);const node=document.createElement(file.type.startsWith("video/")?"video":"img");node.src=url;if(node.tagName==="VIDEO"){node.controls=true;node.playsInline=true;}else node.alt=label;const wrap=document.createElement("div");wrap.append(node);const cap=document.createElement("small");cap.textContent=label;wrap.append(cap);el.append(wrap);}}
async function publishPost(){const text=$("#post-text").value.trim(),file=$("#post-media").files[0],motion=$("#post-live-motion").files[0];if(!text&&!file)return toast("Add a caption, photo, or video before publishing.");if(motion&&(!file||!file.type.startsWith("image/")))return toast("A Live Photo motion clip needs a still image attachment.");const button=$("#publish-post");button.disabled=true;button.textContent="Uploading…";try{let main=null,live=null;if(file)main=await uploadMedia(file,"posts");if(motion)live=await uploadMedia(motion,"live-motion");const post={id:"p"+Date.now(),name:currentName(),initial:initials(currentName()),time:"Just now",text,likes:0,liked:false,mine:true,avatar_url:state.profile.avatar_url,media_url:main?.url||null,media_type:main?.type||null,live_photo_url:live?.url||null,comment_count:0};if(sb&&!state.user?.id.startsWith("demo-")){const {data,error}=await sb.from("posts").insert({user_id:state.user.id,content:text||"",media_url:post.media_url,media_type:post.media_type,live_photo_url:post.live_photo_url}).select().single();if(error)throw error;post.id=data.id;}state.posts.unshift(post);$("#post-dialog").close();$("#post-form").reset();$("#post-preview").innerHTML="";setPage("home");toast("Your post is live!");}catch(error){toast("Post failed: "+(error.message||"Please try again."));}finally{button.disabled=false;button.textContent="Publish";}}
async function loadComments(postId){if(!sb||!state.user||state.user.id.startsWith("demo-"))return state.comments[postId]||[];const {data,error}=await sb.from("comments").select("*, profiles(display_name)").eq("post_id",postId).order("created_at",{ascending:true});if(error)throw error;state.comments[postId]=(data||[]).map(c=>({...c,name:c.profiles?.display_name||"MyImus Member"}));return state.comments[postId];}
function renderComments(items){$("#comment-list").innerHTML=items.length?items.map(c=>`<div class="comment-item"><div class="comment-meta">${escapeHTML(c.name||"MyImus Member")}</div>${c.content?`<p class="comment-body">${escapeHTML(c.content)}</p>`:""}${c.sticker?`<div class="comment-sticker">${escapeHTML(c.sticker)}</div>`:""}${c.media_url?`<div class="comment-attachment">${c.media_type==="video"?`<video src="${escapeHTML(c.media_url)}" controls playsinline></video>`:`<img src="${escapeHTML(c.media_url)}" alt="Comment attachment" loading="lazy">`}</div>`:""}${c.live_photo_url?`<span class="live-badge">◉ LIVE PHOTO</span><video src="${escapeHTML(c.live_photo_url)}" controls playsinline></video>`:""}</div>`).join(""):`<p class="muted">No comments yet. Start the conversation.</p>`;}
async function openComments(postId){state.activePost=postId;state.selectedSticker="";$("#comment-form").reset();$("#comment-preview").innerHTML="";$("#comment-dialog").showModal();$("#comment-list").innerHTML='<p class="muted">Loading comments…</p>';try{renderComments(await loadComments(postId));}catch(error){$("#comment-list").innerHTML='<p class="muted">Could not load comments. Check your Supabase setup.</p>';toast(error.message||"Comments could not be loaded.");}}
async function publishComment(){const text=$("#comment-text").value.trim(),file=$("#comment-media").files[0],motion=$("#comment-live-motion").files[0],sticker=state.selectedSticker;if(!text&&!file&&!sticker)return toast("Write a comment or attach media or a sticker.");if(motion&&(!file||!file.type.startsWith("image/")))return toast("A Live Photo motion clip needs a still image attachment.");const button=$("#publish-comment");button.disabled=true;button.textContent="Sending…";try{let media=null,live=null;if(file)media=await uploadMedia(file,"comments");if(motion)live=await uploadMedia(motion,"comment-live-motion");const comment={id:"c"+Date.now(),post_id:state.activePost,name:currentName(),content:text,sticker,media_url:media?.url||null,media_type:media?.type||null,live_photo_url:live?.url||null};if(sb&&!state.user?.id.startsWith("demo-")){const {data,error}=await sb.from("comments").insert({post_id:state.activePost,user_id:state.user.id,content:text,sticker:sticker||null,media_url:comment.media_url,media_type:comment.media_type,live_photo_url:comment.live_photo_url}).select().single();if(error)throw error;comment.id=data.id;}state.comments[state.activePost]=state.comments[state.activePost]||[];state.comments[state.activePost].push(comment);const post=state.posts.find(p=>p.id===state.activePost);if(post)post.comment_count=(post.comment_count||0)+1;renderComments(state.comments[state.activePost]);$("#comment-form").reset();$("#comment-preview").innerHTML="";state.selectedSticker="";toast("Comment added.");}catch(error){toast("Comment failed: "+(error.message||"Please try again."));}finally{button.disabled=false;button.textContent="Comment";}}
async function loadProfile(){if(!sb||!state.user||state.user.id.startsWith("demo-"))return;const {data,error}=await sb.from("profiles").select("display_name,bio,username,avatar_url,cover_url").eq("id",state.user.id).maybeSingle();if(error)throw error;if(data){state.profile={...state.profile,...data};if(data.display_name)state.user.user_metadata={...(state.user.user_metadata||{}),display_name:data.display_name};}}
async function loadStoriesAndThoughts(){if(!sb||!state.user||state.user.id.startsWith("demo-"))return;const now=new Date().toISOString();const [sr,tr]=await Promise.all([sb.from("stories").select("*,profiles(display_name,avatar_url)").gt("expires_at",now).order("created_at",{ascending:false}).limit(30),sb.from("thoughts").select("*,profiles(display_name,avatar_url)").gt("expires_at",now).order("created_at",{ascending:false}).limit(30)]);if(sr.error)throw sr.error;if(tr.error)throw tr.error;state.stories=(sr.data||[]).map(x=>({...x,name:x.profiles?.display_name||"MyImus Member",avatar_url:x.profiles?.avatar_url,time:new Date(x.created_at).toLocaleString()}));state.thoughts=(tr.data||[]).map(x=>({...x,name:x.profiles?.display_name||"MyImus Member",avatar_url:x.profiles?.avatar_url,time:new Date(x.created_at).toLocaleString()}));}
function openEditProfile(){if(!state.user)return openAuth();$("#profile-name").value=currentName();$("#profile-username").value=state.profile.username||"";$("#profile-bio").value=state.profile.bio||"";$("#profile-preview").innerHTML="";$("#profile-form").reset?.();$("#profile-name").value=currentName();$("#profile-username").value=state.profile.username||"";$("#profile-bio").value=state.profile.bio||"";$("#profile-dialog").showModal();}
async function saveProfile(){const name=$("#profile-name").value.trim(),username=$("#profile-username").value.trim().toLowerCase().replace(/^@/,""),bio=$("#profile-bio").value.trim(),avatarFile=$("#profile-avatar-file").files[0],coverFile=$("#profile-cover-file").files[0];if(name.length<2)return toast("Display name must be at least 2 characters.");if(username&&!/^[a-z0-9_]{3,24}$/.test(username))return toast("Username must be 3–24 characters using letters, numbers, or underscores.");const button=$("#save-profile");button.disabled=true;button.textContent="Saving…";try{let avatar_url=state.profile.avatar_url,cover_url=state.profile.cover_url;if(avatarFile){if(!avatarFile.type.startsWith("image/"))throw new Error("Profile pictures must be images.");avatar_url=(await uploadMedia(avatarFile,"avatars")).url;}if(coverFile){if(!coverFile.type.startsWith("image/"))throw new Error("Cover photos must be images.");cover_url=(await uploadMedia(coverFile,"covers")).url;}const profile={display_name:name,username:username||null,bio,avatar_url,cover_url};if(sb&&!state.user.id.startsWith("demo-")){const {error}=await sb.from("profiles").upsert({id:state.user.id,...profile},{onConflict:"id"});if(error)throw error;const {error:authError}=await sb.auth.updateUser({data:{display_name:name}});if(authError)throw authError;}state.profile={...state.profile,...profile};state.user.user_metadata={...(state.user.user_metadata||{}),display_name:name};$("#profile-dialog").close();render();toast("Your profile has been updated.");}catch(error){toast("Profile could not be saved: "+(error.message||"Please try again."));}finally{button.disabled=false;button.textContent="Save profile";}}
async function publishThought(){const content=$("#thought-text").value.trim();if(!content)return toast("Write a thought first.");try{const item={id:"t"+Date.now(),user_id:state.user?.id,name:currentName(),avatar_url:state.profile.avatar_url,content,time:"Just now",expires_at:new Date(Date.now()+24*60*60*1000).toISOString()};if(sb&&!state.user.id.startsWith("demo-")){const {data,error}=await sb.from("thoughts").insert({user_id:state.user.id,content}).select().single();if(error)throw error;item.id=data.id;}state.thoughts.unshift(item);$("#thought-dialog").close();$("#thought-form").reset();render();toast("Thought shared for 24 hours.");}catch(error){toast("Thought could not be shared: "+(error.message||"Try again."));}}
async function publishStory(){const file=$("#story-media").files[0],caption=$("#story-caption").value.trim();if(!file)return toast("Choose a photo or video first.");try{const media=await uploadMedia(file,"stories");const item={id:"s"+Date.now(),user_id:state.user?.id,name:currentName(),avatar_url:state.profile.avatar_url,media_url:media.url,media_type:media.type,caption,time:"Just now",expires_at:new Date(Date.now()+24*60*60*1000).toISOString()};if(sb&&!state.user.id.startsWith("demo-")){const {data,error}=await sb.from("stories").insert({user_id:state.user.id,media_url:media.url,media_type:media.type,caption}).select().single();if(error)throw error;item.id=data.id;item.created_at=data.created_at;}state.stories.unshift(item);$("#story-dialog").close();$("#story-form").reset();render();toast("Story shared. It expires in 24 hours.");}catch(error){toast("Story could not be shared: "+(error.message||"Try again."));}}
function viewStory(id){const st=state.stories.find(x=>String(x.id)===String(id));if(!st)return;$("#story-view-content").innerHTML=`<div class="story-view-head">${avatarMarkup(st.name,st.avatar_url)}<strong>${escapeHTML(st.name)}</strong></div>${st.media_type==="video"?`<video src="${escapeHTML(st.media_url)}" controls autoplay playsinline></video>`:`<img src="${escapeHTML(st.media_url)}" alt="Story">`}<p>${escapeHTML(st.caption||"")}</p>`;$("#story-viewer").showModal();}
function addPerson(id){if(hasSupabase&&!state.user)return openAuth("login");const p=state.people.find(x=>x.id===id);if(!p)return;p.status="sent";state.notifications.unshift({title:"Friend request sent",body:`Your request to connect with ${p.name} was sent.`});render();toast("Connection request sent.");}
function openMessage(name,id){if(hasSupabase&&!state.user)return openAuth("login");$("#message-title").textContent="Message "+name;$("#message-dialog").dataset.person=id;$("#message-dialog").dataset.name=name;$("#message-dialog").showModal();}
function sendMessage(){const text=$("#message-text").value.trim();if(!text)return toast("Write a message first.");const d=$("#message-dialog"),id=d.dataset.person,name=d.dataset.name;let chat=state.messages.find(m=>m.personId===id);if(!chat){chat={id:"c"+Date.now(),personId:id,name,initial:initials(name),last:""};state.messages.unshift(chat);}chat.last=text;chat.items=chat.items||[];chat.items.push({mine:true,text});d.close();$("#message-text").value="";setPage("messages");toast("Message saved in this demo.");}
document.addEventListener("click",async e=>{const page=e.target.closest("[data-page]")?.dataset.page;if(page){setPage(page);return;}const action=e.target.closest("[data-action]")?.dataset.action;if(action==="new-post"){if(!state.user)return openAuth();$("#post-dialog").showModal();}if(action==="new-story"){if(!state.user)return openAuth();$("#story-dialog").showModal();}if(action==="new-thought"){if(!state.user)return openAuth();$("#thought-dialog").showModal();}if(action==="auth"){if(state.user)signOut();else openAuth();}if(action==="search"){setPage("people");setTimeout(()=>$("#people-search")?.focus(),50);}if(action==="edit-profile")openEditProfile();const story=e.target.closest("[data-story]")?.dataset.story;if(story)viewStory(story);const add=e.target.closest("[data-add]")?.dataset.add;if(add)addPerson(add);const like=e.target.closest("[data-like]")?.dataset.like;if(like){const p=state.posts.find(x=>x.id===like);if(p){p.liked=!p.liked;p.likes+=p.liked?1:-1;render();}}const comment=e.target.closest("[data-comment]")?.dataset.comment;if(comment)openComments(comment);const share=e.target.closest("[data-share]")?.dataset.share;if(share){if(navigator.share)navigator.share({title:"MyImus post",text:state.posts.find(p=>p.id===share)?.text}).catch(()=>{});else toast("Sharing is not supported on this device.");}const sticker=e.target.closest("[data-sticker]")?.dataset.sticker;if(sticker){state.selectedSticker=sticker;$("#comment-text").value=$("#comment-text").value+sticker;toast("Sticker added to your comment.");}const chat=e.target.closest("[data-chat]")?.dataset.chat;if(chat){const m=state.messages.find(x=>x.id===chat);if(m)openMessage(m.name,m.personId);}});
document.addEventListener("input",e=>{if(e.target.id==="people-search"){const q=e.target.value.toLowerCase();document.querySelectorAll("[data-person-row]").forEach(row=>{const p=state.people.find(x=>x.id===row.dataset.personRow);row.style.display=p.name.toLowerCase().includes(q)?"flex":"none";});}});
document.addEventListener("change",e=>{if(e.target.id==="theme-switch"){state.theme=e.target.checked?"dark":"light";localStorage.setItem("myimus-theme",state.theme);render();}if(["post-media","post-live-motion"].includes(e.target.id))setPreview("#post-preview",$("#post-media").files[0],$("#post-live-motion").files[0]);if(["comment-media","comment-live-motion"].includes(e.target.id))setPreview("#comment-preview",$("#comment-media").files[0],$("#comment-live-motion").files[0]);if(e.target.id==="story-media")setPreview("#story-preview",$("#story-media").files[0],null);if(["profile-avatar-file","profile-cover-file"].includes(e.target.id))setPreview("#profile-preview",$("#profile-avatar-file").files[0],$("#profile-cover-file").files[0]);});
$("#auth-form").addEventListener("submit",handleAuth);$("#auth-switch").addEventListener("click",()=>openAuth(state.mode==="login"?"signup":"login"));$("#post-form").addEventListener("submit",e=>{if(e.submitter?.id==="publish-post"){e.preventDefault();publishPost();}});$("#message-form").addEventListener("submit",e=>{if(e.submitter?.id==="send-message"){e.preventDefault();sendMessage();}});$("#comment-form").addEventListener("submit",e=>{if(e.submitter?.id==="publish-comment"){e.preventDefault();publishComment();}});$("#profile-form").addEventListener("submit",e=>{if(e.submitter?.id==="save-profile"){e.preventDefault();saveProfile();}});$("#thought-form").addEventListener("submit",e=>{if(e.submitter?.id==="publish-thought"){e.preventDefault();publishThought();}});$("#story-form").addEventListener("submit",e=>{if(e.submitter?.id==="publish-story"){e.preventDefault();publishStory();}});
async function refreshFeed(){if(!sb||!state.user||state.user.id.startsWith("demo-"))return;const {data,error}=await sb.from("posts").select("*, profiles(display_name,avatar_url)").order("created_at",{ascending:false}).limit(50);if(error)throw error;state.posts=(data||[]).map(p=>({id:p.id,name:p.profiles?.display_name||"MyImus Member",avatar_url:p.profiles?.avatar_url,initial:initials(p.profiles?.display_name||"MyImus Member"),time:new Date(p.created_at).toLocaleString(),text:p.content||"",likes:0,liked:false,mine:p.user_id===state.user.id,media_url:p.media_url,media_type:p.media_type,live_photo_url:p.live_photo_url,comment_count:0}));}
async function init(){
  state.posts=[...starterPosts];
  state.people=starterPeople.map(x=>({...x}));
  applyTheme();
  if(sb){
    try {
      // Supabase JS restores the persisted session and refreshes expiring tokens.
      const {data,error}=await sb.auth.getSession();
      if(error) throw error;
      state.user=data.session?.user||null;
      // Keep this callback synchronous; do not await work inside onAuthStateChange.
      sb.auth.onAuthStateChange((event,session)=>{
        state.user=session?.user||null;
        if(["SIGNED_IN","SIGNED_OUT","USER_UPDATED","PASSWORD_RECOVERY"].includes(event)) {
          Promise.resolve().then(()=>render());
        }
      });
    } catch(error) {
      console.error("MyImus session initialization failed:",error);
      toast("Could not restore your session. Please log in again.");
      state.user=null;
    }
  } else {
    // Explicit local demo account; no remote account or cloud session exists.
    state.user=demoUser;
  }
  if(sb&&state.user){
    try { await loadProfile(); await Promise.all([refreshFeed(),loadStoriesAndThoughts()]); }
    catch(error){console.warn("Could not load remote feed:",error);toast("Feed could not load. Check the media/social schema setup.");}
  }
  state.authReady=true;
  render();
  if("serviceWorker" in navigator&&location.protocol!=="file:") {
    navigator.serviceWorker.register("./sw.js").catch(error=>console.warn("Service worker registration failed:",error));
  }
}
init();
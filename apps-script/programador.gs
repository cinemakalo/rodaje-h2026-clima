// RODAJE H2026: programador externo de prueba.
// Configurar GITHUB_TOKEN en Propiedades del script, nunca en el código.
// Token de alcance limitado al repositorio, Actions: write y Contents: read.
const REPO = 'cinemakalo/rodaje-h2026-clima';
const RAMA = 'desarrollo-h2026';
const FLUJOS = ['manual.yml','dgt.yml'];
function actualizarCarreteras() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
    if (!token) throw new Error('Falta configurar GITHUB_TOKEN');
    const headers = {Authorization:'Bearer '+token, Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
    const errores = [];
    for (const flujo of FLUJOS) {
      try {
        const url = 'https://api.github.com/repos/'+REPO+'/actions/workflows/'+flujo;
        const r = UrlFetchApp.fetch(url+'/runs?branch='+encodeURIComponent(RAMA)+'&per_page=10',{headers,muteHttpExceptions:true});
        if(r.getResponseCode()!==200) throw new Error('Consulta HTTP '+r.getResponseCode());
        const runs=JSON.parse(r.getContentText()).workflow_runs;
        if(!Array.isArray(runs)) throw new Error('Respuesta inválida');
        if(runs.some(x=>x.status!=='completed')) continue;
        if(runs.some(x=>x.conclusion==='success' && Date.now()-Date.parse(x.updated_at)<9*60000)) continue;
        const d=UrlFetchApp.fetch(url+'/dispatches',{method:'post',headers,contentType:'application/json',payload:JSON.stringify({ref:RAMA}),muteHttpExceptions:true});
        if(d.getResponseCode()!==204) throw new Error('Activación HTTP '+d.getResponseCode());
        console.log(flujo+': activación solicitada');
      } catch(e) { errores.push(flujo+': '+e.message); }
    }
    if(errores.length) throw new Error(errores.join('; '));
  } finally {lock.releaseLock();}
}
function instalarProgramador() {
  for(const t of ScriptApp.getProjectTriggers()) {
    if(t.getHandlerFunction()==='actualizarCarreteras') ScriptApp.deleteTrigger(t);
  }
  ScriptApp.newTrigger('actualizarCarreteras').timeBased().everyMinutes(10).create();
}

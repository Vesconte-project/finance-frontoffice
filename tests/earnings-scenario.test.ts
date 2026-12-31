import assert from 'node:assert/strict'
import test from 'node:test'
import {parseScenario,scenarioInputs} from '../lib/earnings-scenario'
const now=Date.parse('2026-11-04T12:00:00Z')
const input={version:'earnings_model_inputs.v1',symbol:'QAS',source:'yahoo_finance',sourceName:'Yahoo Finance',currency:'USD',eps:2,epsBasis:'provider_trailing_eps',observedAt:'2026-11-04T11:00:00Z',price:40,priceDate:'2026-11-04',priceBasis:'raw'}
test('model inputs require current native attested source metadata',()=>{
 assert.ok(scenarioInputs(input,'QAS',now))
 for(const patch of [{currency:'GBX'},{eps:-1},{eps:true},{observedAt:'2026-10-01T11:00:00Z'},{priceDate:'2026-11-03'},{sourceName:undefined},{priceBasis:'adjusted'}])assert.equal(scenarioInputs({...input,...patch},'QAS',now),null)
 assert.equal(scenarioInputs(input,'OTHER',now),null)
})
test('model inputs and a scenario name any source that the backend names, and refuse one without a name',()=>{
 const sec = { source: 'sec_edgar', sourceName: 'US Securities and Exchange Commission (SEC)' }
 assert.deepEqual(scenarioInputs(input,'QAS',now),input)
 assert.deepEqual(scenarioInputs({...input,sourceName:null},'QAS',now),{...input,sourceName:'Source name not available now'})
 assert.deepEqual(scenarioInputs({...input,...sec},'QAS',now),{...input,...sec})
 for(const bad of [{sourceName:undefined},{...sec,sourceName:' '},{...sec,source:null}])assert.equal(scenarioInputs({...input,...bad},'QAS',now),null)
 const today=new Date().toISOString(),fresh={...input,observedAt:today,priceDate:today.slice(0,10)}
 const answer=(inputs:object)=>({available:true,ticker:'QAS',methodologyVersion:'terminal_earnings_scenario.v1',assumptions:{growthPercent:5,exitPe:20,requiredReturnPercent:8,years:10},
  inputs,projectedPrice:60,presentValue:30,differenceFraction:-.25,growthAxis:[5],exitPeAxis:[20],grid:[[{value:30,differenceFraction:-.25}]],methodLine:'Method.'})
 assert.equal(parseScenario(answer(fresh),'QAS')?.inputs.sourceName,'Yahoo Finance')
 assert.equal(parseScenario(answer({...fresh,...sec}),'QAS')?.inputs.sourceName,sec.sourceName)
 assert.equal(parseScenario(answer({...fresh,sourceName:undefined}),'QAS'),null)
})

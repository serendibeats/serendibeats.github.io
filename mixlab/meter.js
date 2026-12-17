// Fourth-order Butterworth filters at 48 kHz, matching the two master analyses.
const filters=[[[[1.32245802939e-08, 2.64491605878e-08, 1.32245802939e-08, 1.0, -1.96041767581, 0.960875025287], [1.0, 2.0, 1.0, 1.0, -1.98314338804, 0.98360603924]], [[0.000295387037733, 0.000590774075466, 0.000295387037733, 1.0, -1.55384905153, 0.612832375829], [1.0, 2.0, 1.0, 1.0, -1.73448852567, 0.817126975031], [1.0, -2.0, 1.0, 1.0, -1.95640266196, 0.956991624966], [1.0, -2.0, 1.0, 1.0, -1.98481216288, 0.985290467746]], [[0.667783409817, -1.33556681963, 0.667783409817, 1.0, -1.48945949788, 0.562820408105], [1.0, -2.0, 1.0, 1.0, -1.70818770249, 0.792321715445]]], [[[9.05552549992e-09, 1.81110509998e-08, 9.05552549992e-09, 1.0, -1.97086754726, 0.971174786054], [1.0, 2.0, 1.0, 1.0, -1.98652683053, 0.987022103494], [1.0, -2.0, 1.0, 1.0, -1.99297322068, 0.992991184883], [1.0, -2.0, 1.0, 1.0, -1.99802625147, 0.998037512954]], [[0.000122954944851, 0.000245909889701, 0.000122954944851, 1.0, -1.65224571474, 0.689421992805], [1.0, 2.0, 1.0, 1.0, -1.80010284642, 0.855000897103], [1.0, -2.0, 1.0, 1.0, -1.95256121661, 0.953280933017], [1.0, -2.0, 1.0, 1.0, -1.98444714439, 0.984988921887]], [[0.00145723672736, 0.00291447345472, 0.00145723672736, 1.0, -1.37858016045, 0.59732072795], [1.0, 2.0, 1.0, 1.0, -1.62830348182, 0.72135598095], [1.0, -2.0, 1.0, 1.0, -1.39621966235, 0.789024890089], [1.0, -2.0, 1.0, 1.0, -1.84666943068, 0.90885278038]]]]
class MixMeter extends AudioWorkletProcessor {
 constructor(options){
  super()
  this.interval=sampleRate/options.processorOptions.rate
  this.next=this.interval;this.n=0
  this.bands=filters[options.processorOptions.chris?0:1].map(b=>b.map(f=>Float64Array.from([...f,0,0])))
  this.energy=[0,0,0];this.peak=0
 }
 process(inputs){
  const channels=inputs[0]
  if(!channels.length)return true
  const left=channels[0],right=channels[1]||left
  for(let i=0;i<left.length;i++){
   const sample=(left[i]+right[i])*.5
   this.peak=Math.max(this.peak,Math.abs(sample))
   for(let k=0;k<3;k++){
    let x=sample
    const sections=this.bands[k]
    for(let j=0;j<sections.length;j++){
     const f=sections[j],v=x*f[0]+f[6]
     f[6]=f[1]*x-f[4]*v+f[7]
     f[7]=f[2]*x-f[5]*v
     x=v
    }
    this.energy[k]+=x*x
   }
   this.n++
   if(this.n>=this.next){
    this.port.postMessage(this.peak<1e-6?[0,0,0]:this.energy.map(v=>Math.pow(v/this.n,.305)))
    this.peak=0;this.energy.fill(0);this.next+=this.interval-this.n;this.n=0
   }
  }
  return true
 }
}
registerProcessor('mix-meter',MixMeter)

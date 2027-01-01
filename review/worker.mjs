import {verifyFiles} from './logic.mjs'
self.onmessage=({data})=>{
  try{
    self.postMessage({result:verifyFiles(data.image,data.files)})
  }catch(error){
    self.postMessage({error:error.message})
  }
}

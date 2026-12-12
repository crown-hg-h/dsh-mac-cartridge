import React from 'react';
import {registerRoot, Composition} from 'remotion';
import {Film, Cover} from './Film';
function Root(){
 return <>
 <Composition id="Cartridge" component={Film} durationInFrames={1200} fps={30} width={1920} height={1080}/>
 <Composition id="Cover" component={Cover} durationInFrames={1} fps={30} width={1920} height={1080}/>
 </>
}
registerRoot(Root);

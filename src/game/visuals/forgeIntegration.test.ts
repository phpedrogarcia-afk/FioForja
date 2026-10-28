import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DESIGN } from '../catalog.ts';
import { calculateForgeMotion, getWorkpieceImpactPoint } from './forgeMotion.ts';
import { drawQuenchWaterSurface } from './forgeEffects.ts';

test('INT-01 raw portrait contact stays within actual 117.8-unit billet', () => {
  const geometry={bladeLength:310,bladeAngle:-.26,bladeShape:.16,design:DEFAULT_DESIGN};
  for(const zone of ['base','mid','tip'] as const){
    const [x,y]=getWorkpieceImpactPoint(510,430,zone,true,geometry);
    const dx=x-510,dy=y-430;
    const longitudinal=dx*Math.cos(-.26)+dy*Math.sin(-.26);
    const lateral=-dx*Math.sin(-.26)+dy*Math.cos(-.26);
    assert.ok(longitudinal>4&&longitudinal<310*.38-6,`${zone}: ${longitudinal} outside raw billet`);
    assert.ok(Math.abs(lateral)<4,`${zone}: ${lateral} off centerline`);
  }
});
test('INT-01 hammer tracks blade during impact deflection',()=>{
  const params={phase:'forge' as const,charging:false,force:0,strikeAnim:.19,targetZone:'mid' as const,time:1,bladeX:510,bladeY:430,bladeAngle:-.26,bladeLength:310,bladeShape:.16,design:DEFAULT_DESIGN,isPortrait:true,recoveryProgress:1,reducedMotion:false};
  const motion=calculateForgeMotion(params);
  const [x,y]=getWorkpieceImpactPoint(510,430,'mid',true,params);
  assert.ok(Math.abs(motion.x+74*420/384-x)<1e-6);
  assert.ok(Math.abs(motion.y+344*420/384-y-motion.bladeDeflectionY)<1e-6);
});
test('INT-01 reduced-motion quench line remains static over time',()=>{
  function points(time:number){const pts:number[][]=[];const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(x:number,y:number){pts.push([x,y]);},stroke(){}} as unknown as CanvasRenderingContext2D;drawQuenchWaterSurface(ctx,860,220,420,time,true,true);return pts;}
  assert.deepEqual(points(0),points(2.7));
});

test('INT-01 deformed long-blade tip contacts the actual curved contour',()=>{
 const geometry={bladeLength:310,bladeAngle:0,bladeShape:.58,bladeWarp:.48,bladeQuality:42,design:DEFAULT_DESIGN};
 const [x,y]=getWorkpieceImpactPoint(0,0,'tip',true,geometry);
 assert.ok(Math.abs(x-185.9442)<.01);
 assert.ok(y>=16.1128&&y<=20.8118,`contact ${y} outside actual Bezier contour`);
});

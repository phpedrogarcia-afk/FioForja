import { defaultSaveData } from '../../src/game/save.ts';
import { calculateSwordAttributes } from '../../src/game/catalog.ts';
export function fixture() {
 const s=structuredClone(defaultSaveData); s.wallet={gold:5000,rubies:200,diamonds:20}; s.inventory.materials.catalyst_astral=3;
 s.gallery=[72,78,85,92].map((quality,i)=>{const design={name:`Doadora ${i+1}`,family:'royal',profile:'long',steel:'steel',guard:'cross',pommel:'disc',wrap:'leather',inscription:'',runes:false,length:1}; const stats=calculateSwordAttributes(design,quality,.02,85,85,85);return {id:`donor_${i}`,design,quality,grade:'Mestre',heatScore:85,forgeScore:85,quenchScore:85,warp:.02,createdAt:1,damage:stats.damage,defense:stats.defense,agility:stats.agility,durability:stats.durability,baseDamage:stats.damage,baseDefense:stats.defense,baseAgility:stats.agility,baseDurability:stats.durability,rarity:'Rara',perks:[],broken:false,favorite:false};});return s;
}

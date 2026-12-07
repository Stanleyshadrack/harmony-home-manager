const ordinals = ['','First','Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth','Ninth','Tenth','Eleventh','Twelfth','Thirteenth','Fourteenth','Fifteenth','Sixteenth','Seventeenth','Eighteenth','Nineteenth'];
const tens = ['', '', 'Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
const ordinalTens = ['', '', 'Twentieth','Thirtieth','Fortieth','Fiftieth','Sixtieth','Seventieth','Eightieth','Ninetieth'];

function ordinal(n:number):string {
 if(n<20)return ordinals[n];
 if(n<100){const t=Math.floor(n/10),r=n%10;return r===0?ordinalTens[t]:tens[t]+'-'+ordinals[r].toLowerCase();}
 const lastTwo=n%100,last=n%10;
 const suffix=lastTwo>=11&&lastTwo<=13?'th':last===1?'st':last===2?'nd':last===3?'rd':'th';
 return n+suffix;
}

/** Presentation only. The API and database continue storing signed integer floors. */
export function formatUnitFloor(value:number|string|null|undefined):string {
 if(value==null||(typeof value==='string'&&value.trim()===''))return 'Floor not set';
 const n=Number(value);
 if(!Number.isSafeInteger(n))return 'Floor not set';
 if(n===0)return 'Ground Floor';
 if(n<0)return ordinal(Math.abs(n))+' Basement';
 return ordinal(n)+' Floor';
}

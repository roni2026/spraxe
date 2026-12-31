// Recognize only known brand tokens at the beginning of a product name.
// Ignore generic words and model numbers, and leave the product record intact.
const catalogBrands = ['Anker','Awei','Baseus','COLMI','Enchen','FIFINE','GearUP','Geeoo','Hoco',
  'HTC','JBL','Joyroom','Kemei','Kiam','MiLi','MOXX','Nothing','QCY','Realme','Titan',
  'Udfine','Valdus','VGR','WiWu'];
const brandByToken = new Map(catalogBrands.map(name => [name.toLowerCase(), name]));

export function titleBrand(name: string) {
  return brandByToken.get(name.trim().split(/\s+/, 1)[0].toLowerCase());
}

export function knownBrand(name: string) {
  return brandByToken.get(name.toLowerCase());
}

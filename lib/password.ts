/**
 * Mot de passe temporaire lisible (spec §8.4) : 3 mots + 2 chiffres.
 * Objectif : pouvoir être transmis de vive voix ou par SMS à un membre de la
 * famille peu à l'aise avec la technique — pas une chaîne aléatoire illisible.
 * L'utilisateur peut le changer quand il veut, jamais obligé.
 */
const WORDS = [
  'soleil', 'riviere', 'baobab', 'grenier', 'marche', 'colline', 'village',
  'lumiere', 'tambour', 'jardin', 'nuage', 'racine', 'sable', 'oiseau',
  'foyer', 'chemin', 'saison', 'etoile', 'panier', 'calebasse', 'savane',
  'orage', 'moisson', 'fontaine', 'cousin', 'ancetre', 'palmier', 'tortue',
]

function randomInt(max: number): number {
  const array = new Uint32Array(1)
  crypto.getRandomValues(array)
  return array[0] % max
}

export function generateTempPassword(): string {
  const words = Array.from({ length: 3 }, () => WORDS[randomInt(WORDS.length)])
  const digits = String(randomInt(90) + 10)
  return `${words.join('-')}-${digits}`
}

export const MIN_PASSWORD_LENGTH = 8

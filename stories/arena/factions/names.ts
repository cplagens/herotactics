// What the fighters of the player are called. Squads remember the position: add only at the end, never change the order.
export const names: Record<string, readonly string[]> = {
  humans: [
    ...["Aldo", "Berna", "Corvin", "Dietmar", "Edda", "Falk", "Gerlind", "Hanno", "Ilse", "Jorin"],
    ...["Kunrad", "Lioba", "Merten", "Notker", "Odila", "Pirmin", "Ruprecht", "Swana"],
  ],
  orcs: [
    ...["Arzuk", "Brakka", "Chorg", "Dushna", "Ekruk", "Fnarg", "Grusha", "Hrokk", "Irgat", "Jazug"],
    ...["Krumm", "Lurza", "Mokrat", "Nazka", "Orbug", "Pruk", "Rugdash", "Skarna"],
  ],
  darkelves: [
    ...["Aelis", "Belsir", "Caldra", "Dhaeven", "Elyss", "Faelor", "Ghilmar", "Hesra", "Ilvane", "Jhaelin"],
    ...["Kaevan", "Lysra", "Maerin", "Nythra", "Oshael", "Phaelra", "Rilven", "Sythae"],
  ],
  demons: [
    ...["Abrax", "Belzik", "Cindra", "Drazmal", "Embra", "Furnax", "Ghorom", "Hexxa", "Ignar", "Jezzik"],
    ...["Kaldrix", "Lavira", "Murzak", "Nixar", "Ozzrak", "Pyrrha", "Razgor", "Scoria"],
  ],
  dwarves: [
    ...["Adalbrand", "Borka", "Dorrin", "Eldrun", "Fjalar", "Gudda", "Hargrim", "Ingra", "Jorunn", "Kettil"],
    ...["Lodrik", "Magna", "Nordri", "Orla", "Ragni", "Sindrik", "Thyra", "Ulfgar"],
  ],
  necromancers: [
    ...["Amarok", "Bleke", "Cruor", "Dolora", "Eschar", "Fenna", "Grabo", "Hollow", "Ismer", "Jammer"],
    ...["Knoch", "Letha", "Morbus", "Nevra", "Ossian", "Pallida", "Rasp", "Sepulk"],
  ],
};

// =============================================================================
// nameLists: os nomes que o FlyBy sugere, escritos por nós
// =============================================================================
// O QUE FAZ
//   Por espécie do SRD (e o Aasimar), os nomes e os sobrenomes que o dado do campo do nome combina (engine/names.js).
//
// FUNÇÕES
//   words(text): a lista de um texto separado por espaços.
//
// DECISÕES E ARMADILHAS
//   - Tudo aqui é NOSSO: nenhum nome vem de livro. O names.test.js compara com a lista do 5e.tools da cópia local e acusa quem coincide;
//     as do livro só entram em tempo de uso, da fonte da pessoa.
//   - Sem separar por gênero: o app não pergunta em lugar nenhum.
//   - Nome novo: uma palavra só, até doze letras, que se leia em voz alta sem tropeço.
// -----------------------------------------------------------------------------

const words = (text) => text.trim().split(/\s+/);

export const NAME_LISTS = {
  Aasimar: {
    first: words(`Auriel Caelis Seraphon Liora Halcyon Veriel Solenne Ithiel Mirael Orison Cassiel Elowyn Raziah Lumen Zadiel Amity Vesper
      Theriel Noemi Haniel Calliope Evandiel Samira Uriah Celesse Adriel Novalie Tavriel Ione Ophelie`),
    last: words(`Dawnmantle Brightwell Highsong Goldenveil Morningward Lightbourne Skyhallow Evenstar Trueflame Whitefeather Sunreach
      Gracefall Hallowmere Daybreaker Clearsight Starvigil Halowick Firstlight Silverchoir Auremont`),
  },
  Dragonborn: {
    first: words(`Azhkar Vrenna Tharzun Kyrrax Ossivra Druvak Zethira Maraxes Sorvash Ixenna Garthax Velkyra Ruzhan Khessa Torvyx Ashkara
      Brazzen Yrithax Nazhira Dorvask Skaeva Orrizar Vashti Krezzin Imrazha Thessarax Jharun Cindrax Umbriza Palzhar`),
    last: words(`Emberscale Vorthane Ashwing Korrazan Stormcrest Drazhkir Flamewarden Oathscale Irontalon Zharradun Goldhorn Skarnath
      Cinderjaw Brightscale Vaermaxis Thunderwake Coalheart Rimefang Azkarath Sunspine`),
  },
  Dwarf: {
    first: words(`Olgara Borrin Thrudi Durgan Hildra Bramma Skorri Maldra Grumdin Ovrik Dagny Torgrim Heldis Brundar Kettil Ysolda Rothgar
      Stenna Gorm Bruni Haldora Orrin Magnild Thorvi Bersi Runhild Dvarin Ingra Hodrik Sigrun`),
    last: words(`Emberforge Deepbell Stonebrow Ironkettle Hammerfall Coalbeard Graniteheart Goldvein Copperpot Anvilsong Boulderback
      Rockhewer Steelbraid Oreseeker Underhall Alebarrel Flintlock Silverpick Mountainhold Brassbuckle`),
  },
  Elf: {
    first: words(`Ithrel Faeryn Sylvaris Aelindra Caelith Nimriel Thalovar Ysera Eryndel Lathiel Maerwyn Orelwyn Selwyn Vaeril Ellisar
      Ilyana Rhovanel Tiriel Aurelis Liriande Corvaen Elenys Hathoriel Miravel Sorrel Ravaelin Isolwen Taeral Quenmar Anwyn`),
    last: words(`Starfen Duskwillow Moonbrook Silverbough Nightbloom Leafwhisper Dawnpetal Mistvale Greenmantle Windsong Everleaf
      Ashenglade Brightriver Thornrose Starweaver Shadowmere Goldenbirch Rainsong Swiftarrow Wintermoss`),
  },
  Gnome: {
    first: words(`Fizwick Tilda Bimbly Nobbin Pipra Quillo Wimbury Dabnie Orlo Trixa Gimbel Sprocket Loopy Zanni Corkin Mimsy Fennick
      Bixby Tumble Noddle Wrenna Jebbin Pockle Dottie Ruddick Zibble Tansy Wizzle Hobnob Kindle`),
    last: words(`Cogswallow Bafflewick Tinkertop Glimmergear Sparkbottle Nimblenose Fiddlewick Copperspring Buttonhook Quickwrench
      Mugwort Gemcutter Puddlejump Clocksworth Thimbleton Fizzlebang Brambleknob Lanternjar Wobbleby Pocketwatch`),
  },
  Goliath: {
    first: words(`Korga Thaldur Ukrana Varkesh Orruk Maelka Tharn Gavruna Keld Aruska Brannok Ilkara Vondar Sethka Grunnhild Horruk
      Naluka Ostrak Raika Durmok Yavanna Kolgrim Enuka Thokmar Ulvara Hargan Torvek Skaldi Mokra Jorunna`),
    last: words(`Cloudstrider Peakbreaker Stormwatcher Avalanche Longclimb Frostshoulder Skyhammer Bearfriend Stonefist Highwalker
      Windcaller Cragborn Snowtread Thunderstep Eaglesight Boulderthrow Summitsong Icebreaker Firekeeper Goatchaser`),
  },
  Halfling: {
    first: words(`Barnaby Posy Tobin Clover Humphrey Marjoram Perkin Bramble Dillon Rosehip Finnegan Hazel Otho Pansy Wilbur Nettie Jolyon
      Daisy Rufus Primrose Merriweth Tillie Barley Juniper Alfie Petal Gulliver Honey Ned Mabel`),
    last: words(`Quickthumb Goodkettle Applecart Butterfield Hillbrook Merrymeal Underbush Pennywhistle Warmhearth Greengarden Honeywell
      Lightfeather Oatcake Puddingstone Sunnybank Thistledown Turnipseed Whistledown Cobblepot Barleymow`),
  },
  Human: {
    first: words(`Rowan Isaura Gareth Linnea Tobias Marisol Edric Talia Corwin Beatrix Desmond Yara Lysander Imogen Osric Zinnia Hollis Annika
      Renard Kerensa Silas Odessa Joss Meredith Tamsin Celeste Bram Ottilie Davian Nerissa`),
    last: words(`Redfern Fairwind Ashdown Blackwood Carrow Hawthorne Lockridge Marlowe Northgate Pemberton Ravenscar Stanhope Thatcher
      Underwood Whitlock Holloway Kestrel Saltmarsh Fletcher Greaves`),
  },
  Orc: {
    first: words(`Brakk Yagra Morgash Druna Kurgan Shazra Gorrim Uzga Throk Marga Ragnash Ovrula Dorgath Skarra Hurzog Nazka Volgrum Brenka
      Azgul Torga Kragg Urshana Grosh Zulka Bolgar Ushra Vark Hagra Rukh Domra`),
    last: words(`Longstride Ashfist Bonebreaker Redtusk Ironjaw Stormhide Wolfsbane Skullsplitter Farwalker Bloodmoon Stonehide Firebrand
      Broadaxe Nightrunner Thunderfist Oakshoulder Steelgaze Blackmane Warhorn Dustrider`),
  },
  Tiefling: {
    first: words(`Vexis Ravel Malakai Zephyra Lucien Nyxara Cassiar Ashmira Damaris Velvet Mordax Sable Ezriel Lilura Kestrin Ember Ravian
      Onyxia Thaddeus Seraphine Zerith Merrow Belisar Indra Valen Ravenna Sorin Carmine Izar Desdemona`),
    last: words(`Blackthorne Hollowell Cindermoor Nightingale Ashgrave Crowmere Duskbane Emberly Grimshaw Harrowgate Vantablack
      Scarlett Thornfield Wyrmwood Ravenhurst Velmire Darkwater Sorrowind Coldfire Mourningstar`),
  },
};

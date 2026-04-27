export interface Airport {
  iata: string;
  city: string;
  name: string;
  country: string;
}

export const AIRPORTS: Airport[] = [
  // ── PARAGUAY ──
  { iata: "ASU", city: "Asunción", name: "Silvio Pettirossi Intl", country: "Paraguay" },
  // ── ARGENTINA ──
  { iata: "EZE", city: "Buenos Aires", name: "Ezeiza Intl", country: "Argentina" },
  { iata: "AEP", city: "Buenos Aires", name: "Aeroparque Jorge Newbery", country: "Argentina" },
  { iata: "COR", city: "Córdoba", name: "Ambrosio Taravella Intl", country: "Argentina" },
  { iata: "MDZ", city: "Mendoza", name: "El Plumerillo Intl", country: "Argentina" },
  { iata: "ROS", city: "Rosario", name: "Islas Malvinas Intl", country: "Argentina" },
  // ── BRASIL ──
  { iata: "GRU", city: "São Paulo", name: "Guarulhos Intl", country: "Brasil" },
  { iata: "CGH", city: "São Paulo", name: "Congonhas", country: "Brasil" },
  { iata: "GIG", city: "Rio de Janeiro", name: "Galeão Intl", country: "Brasil" },
  { iata: "SDU", city: "Rio de Janeiro", name: "Santos Dumont", country: "Brasil" },
  { iata: "BSB", city: "Brasília", name: "Presidente J.K. Intl", country: "Brasil" },
  { iata: "SSA", city: "Salvador", name: "Luís Eduardo Magalhães Intl", country: "Brasil" },
  { iata: "FOR", city: "Fortaleza", name: "Pinto Martins Intl", country: "Brasil" },
  { iata: "REC", city: "Recife", name: "Guararapes Intl", country: "Brasil" },
  { iata: "POA", city: "Porto Alegre", name: "Salgado Filho Intl", country: "Brasil" },
  { iata: "CWB", city: "Curitiba", name: "Afonso Pena Intl", country: "Brasil" },
  { iata: "MAO", city: "Manaus", name: "Eduardo Gomes Intl", country: "Brasil" },
  { iata: "IGU", city: "Foz do Iguaçu", name: "Cataratas Intl", country: "Brasil" },
  // ── CHILE ──
  { iata: "SCL", city: "Santiago", name: "Arturo Merino Benítez Intl", country: "Chile" },
  { iata: "PMC", city: "Puerto Montt", name: "El Tepual Intl", country: "Chile" },
  // ── URUGUAY ──
  { iata: "MVD", city: "Montevideo", name: "Carrasco Intl", country: "Uruguay" },
  // ── BOLIVIA ──
  { iata: "VVI", city: "Santa Cruz", name: "Viru Viru Intl", country: "Bolivia" },
  { iata: "LPB", city: "La Paz", name: "El Alto Intl", country: "Bolivia" },
  // ── PERÚ ──
  { iata: "LIM", city: "Lima", name: "Jorge Chávez Intl", country: "Perú" },
  { iata: "CUZ", city: "Cusco", name: "Alejandro Velasco Astete Intl", country: "Perú" },
  // ── COLOMBIA ──
  { iata: "BOG", city: "Bogotá", name: "El Dorado Intl", country: "Colombia" },
  { iata: "MDE", city: "Medellín", name: "José María Córdova Intl", country: "Colombia" },
  { iata: "CTG", city: "Cartagena", name: "Rafael Núñez Intl", country: "Colombia" },
  { iata: "CLO", city: "Cali", name: "Alfonso Bonilla Aragón Intl", country: "Colombia" },
  // ── ECUADOR ──
  { iata: "UIO", city: "Quito", name: "Mariscal Sucre Intl", country: "Ecuador" },
  { iata: "GYE", city: "Guayaquil", name: "José Joaquín de Olmedo Intl", country: "Ecuador" },
  // ── VENEZUELA ──
  { iata: "CCS", city: "Caracas", name: "Simón Bolívar Intl", country: "Venezuela" },
  // ── PANAMÁ ──
  { iata: "PTY", city: "Ciudad de Panamá", name: "Tocumen Intl", country: "Panamá" },
  // ── COSTA RICA ──
  { iata: "SJO", city: "San José", name: "Juan Santamaría Intl", country: "Costa Rica" },
  // ── MÉXICO ──
  { iata: "MEX", city: "Ciudad de México", name: "Benito Juárez Intl", country: "México" },
  { iata: "CUN", city: "Cancún", name: "Cancún Intl", country: "México" },
  { iata: "GDL", city: "Guadalajara", name: "Miguel Hidalgo y Costilla Intl", country: "México" },
  { iata: "MTY", city: "Monterrey", name: "General Mariano Escobedo Intl", country: "México" },
  { iata: "SJD", city: "Los Cabos", name: "Los Cabos Intl", country: "México" },
  { iata: "PVR", city: "Puerto Vallarta", name: "Gustavo Díaz Ordaz Intl", country: "México" },
  { iata: "OAX", city: "Oaxaca", name: "Oaxaca Intl", country: "México" },
  // ── CUBA ──
  { iata: "HAV", city: "La Habana", name: "José Martí Intl", country: "Cuba" },
  // ── REP. DOMINICANA ──
  { iata: "SDQ", city: "Santo Domingo", name: "Las Américas Intl", country: "Rep. Dominicana" },
  { iata: "PUJ", city: "Punta Cana", name: "Punta Cana Intl", country: "Rep. Dominicana" },
  // ── ESTADOS UNIDOS ──
  { iata: "MIA", city: "Miami", name: "Miami Intl", country: "Estados Unidos" },
  { iata: "JFK", city: "Nueva York", name: "John F. Kennedy Intl", country: "Estados Unidos" },
  { iata: "EWR", city: "Nueva York", name: "Newark Liberty Intl", country: "Estados Unidos" },
  { iata: "LGA", city: "Nueva York", name: "LaGuardia", country: "Estados Unidos" },
  { iata: "LAX", city: "Los Ángeles", name: "Los Angeles Intl", country: "Estados Unidos" },
  { iata: "ORD", city: "Chicago", name: "O'Hare Intl", country: "Estados Unidos" },
  { iata: "MDW", city: "Chicago", name: "Midway Intl", country: "Estados Unidos" },
  { iata: "ATL", city: "Atlanta", name: "Hartsfield-Jackson Intl", country: "Estados Unidos" },
  { iata: "IAH", city: "Houston", name: "George Bush Intercontinental", country: "Estados Unidos" },
  { iata: "HOU", city: "Houston", name: "William P. Hobby", country: "Estados Unidos" },
  { iata: "DFW", city: "Dallas", name: "Dallas/Fort Worth Intl", country: "Estados Unidos" },
  { iata: "DEN", city: "Denver", name: "Denver Intl", country: "Estados Unidos" },
  { iata: "SFO", city: "San Francisco", name: "San Francisco Intl", country: "Estados Unidos" },
  { iata: "SEA", city: "Seattle", name: "Seattle-Tacoma Intl", country: "Estados Unidos" },
  { iata: "LAS", city: "Las Vegas", name: "Harry Reid Intl", country: "Estados Unidos" },
  { iata: "PHX", city: "Phoenix", name: "Phoenix Sky Harbor Intl", country: "Estados Unidos" },
  { iata: "MCO", city: "Orlando", name: "Orlando Intl", country: "Estados Unidos" },
  { iata: "CLT", city: "Charlotte", name: "Charlotte Douglas Intl", country: "Estados Unidos" },
  { iata: "BOS", city: "Boston", name: "Logan Intl", country: "Estados Unidos" },
  { iata: "IAD", city: "Washington DC", name: "Dulles Intl", country: "Estados Unidos" },
  { iata: "DCA", city: "Washington DC", name: "Reagan National", country: "Estados Unidos" },
  { iata: "SAN", city: "San Diego", name: "San Diego Intl", country: "Estados Unidos" },
  { iata: "TPA", city: "Tampa", name: "Tampa Intl", country: "Estados Unidos" },
  { iata: "FLL", city: "Fort Lauderdale", name: "Fort Lauderdale-Hollywood Intl", country: "Estados Unidos" },
  { iata: "HNL", city: "Honolulu", name: "Daniel K. Inouye Intl", country: "Estados Unidos" },
  { iata: "MSY", city: "Nueva Orleans", name: "Louis Armstrong Intl", country: "Estados Unidos" },
  { iata: "SLC", city: "Salt Lake City", name: "Salt Lake City Intl", country: "Estados Unidos" },
  { iata: "PDX", city: "Portland", name: "Portland Intl", country: "Estados Unidos" },
  { iata: "BNA", city: "Nashville", name: "Nashville Intl", country: "Estados Unidos" },
  { iata: "RDU", city: "Raleigh", name: "Raleigh-Durham Intl", country: "Estados Unidos" },
  { iata: "PHL", city: "Filadelfia", name: "Philadelphia Intl", country: "Estados Unidos" },
  { iata: "MSP", city: "Minneapolis", name: "Minneapolis-Saint Paul Intl", country: "Estados Unidos" },
  { iata: "DTW", city: "Detroit", name: "Detroit Metropolitan Wayne County", country: "Estados Unidos" },
  { iata: "STL", city: "San Luis", name: "St. Louis Lambert Intl", country: "Estados Unidos" },
  { iata: "OAK", city: "Oakland", name: "Oakland Intl", country: "Estados Unidos" },
  { iata: "SJC", city: "San José CA", name: "Mineta San José Intl", country: "Estados Unidos" },
  { iata: "SMF", city: "Sacramento", name: "Sacramento Intl", country: "Estados Unidos" },
  // ── CANADÁ ──
  { iata: "YYZ", city: "Toronto", name: "Pearson Intl", country: "Canadá" },
  { iata: "YVR", city: "Vancouver", name: "Vancouver Intl", country: "Canadá" },
  { iata: "YUL", city: "Montreal", name: "Montréal-Trudeau Intl", country: "Canadá" },
  { iata: "YYC", city: "Calgary", name: "Calgary Intl", country: "Canadá" },
  { iata: "YEG", city: "Edmonton", name: "Edmonton Intl", country: "Canadá" },
  { iata: "YOW", city: "Ottawa", name: "Ottawa Macdonald-Cartier Intl", country: "Canadá" },
  { iata: "YHZ", city: "Halifax", name: "Halifax Stanfield Intl", country: "Canadá" },
  { iata: "YWG", city: "Winnipeg", name: "Richardson Intl", country: "Canadá" },
  { iata: "YQB", city: "Québec", name: "Québec City Jean Lesage Intl", country: "Canadá" },
  { iata: "YYJ", city: "Victoria", name: "Victoria Intl", country: "Canadá" },
  // ── REINO UNIDO ──
  { iata: "LHR", city: "Londres", name: "Heathrow", country: "Reino Unido" },
  { iata: "LGW", city: "Londres", name: "Gatwick", country: "Reino Unido" },
  { iata: "STN", city: "Londres", name: "Stansted", country: "Reino Unido" },
  { iata: "EDI", city: "Edimburgo", name: "Edinburgh Airport", country: "Reino Unido" },
  { iata: "MAN", city: "Manchester", name: "Manchester Airport", country: "Reino Unido" },
  { iata: "BHX", city: "Birmingham", name: "Birmingham Airport", country: "Reino Unido" },
  { iata: "GLA", city: "Glasgow", name: "Glasgow Intl", country: "Reino Unido" },
  // ── ESPAÑA ──
  { iata: "MAD", city: "Madrid", name: "Adolfo Suárez Madrid-Barajas", country: "España" },
  { iata: "BCN", city: "Barcelona", name: "El Prat", country: "España" },
  { iata: "AGP", city: "Málaga", name: "Málaga-Costa del Sol", country: "España" },
  { iata: "PMI", city: "Palma de Mallorca", name: "Son Sant Joan", country: "España" },
  { iata: "LPA", city: "Las Palmas", name: "Gran Canaria", country: "España" },
  { iata: "SVQ", city: "Sevilla", name: "Sevilla", country: "España" },
  { iata: "VLC", city: "Valencia", name: "Valencia", country: "España" },
  { iata: "BIO", city: "Bilbao", name: "Bilbao", country: "España" },
  // ── FRANCIA ──
  { iata: "CDG", city: "París", name: "Charles de Gaulle", country: "Francia" },
  { iata: "ORY", city: "París", name: "Orly", country: "Francia" },
  { iata: "NCE", city: "Niza", name: "Côte d'Azur", country: "Francia" },
  { iata: "LYS", city: "Lyon", name: "Saint-Exupéry", country: "Francia" },
  { iata: "MRS", city: "Marsella", name: "Provence", country: "Francia" },
  // ── ALEMANIA ──
  { iata: "FRA", city: "Frankfurt", name: "Frankfurt am Main", country: "Alemania" },
  { iata: "MUC", city: "Múnich", name: "Franz Josef Strauss Intl", country: "Alemania" },
  { iata: "BER", city: "Berlín", name: "Brandenburg Intl", country: "Alemania" },
  { iata: "HAM", city: "Hamburgo", name: "Hamburg Airport", country: "Alemania" },
  { iata: "DUS", city: "Düsseldorf", name: "Düsseldorf Intl", country: "Alemania" },
  // ── ITALIA ──
  { iata: "FCO", city: "Roma", name: "Fiumicino", country: "Italia" },
  { iata: "MXP", city: "Milán", name: "Malpensa", country: "Italia" },
  { iata: "VCE", city: "Venecia", name: "Marco Polo", country: "Italia" },
  { iata: "NAP", city: "Nápoles", name: "Capodichino", country: "Italia" },
  { iata: "FLR", city: "Florencia", name: "Peretola", country: "Italia" },
  { iata: "BLQ", city: "Bolonia", name: "Guglielmo Marconi", country: "Italia" },
  { iata: "PMO", city: "Palermo", name: "Falcone Borsellino", country: "Italia" },
  // ── PAÍSES BAJOS ──
  { iata: "AMS", city: "Ámsterdam", name: "Schiphol", country: "Países Bajos" },
  // ── PORTUGAL ──
  { iata: "LIS", city: "Lisboa", name: "Humberto Delgado", country: "Portugal" },
  { iata: "OPO", city: "Porto", name: "Francisco Sá Carneiro", country: "Portugal" },
  { iata: "FAO", city: "Faro", name: "Faro", country: "Portugal" },
  // ── SUIZA ──
  { iata: "ZRH", city: "Zúrich", name: "Zürich Airport", country: "Suiza" },
  { iata: "GVA", city: "Ginebra", name: "Geneva Airport", country: "Suiza" },
  // ── AUSTRIA ──
  { iata: "VIE", city: "Viena", name: "Vienna Intl", country: "Austria" },
  // ── BÉLGICA ──
  { iata: "BRU", city: "Bruselas", name: "Brussels Airport", country: "Bélgica" },
  // ── IRLANDA ──
  { iata: "DUB", city: "Dublín", name: "Dublin Airport", country: "Irlanda" },
  // ── GRECIA ──
  { iata: "ATH", city: "Atenas", name: "Eleftherios Venizelos Intl", country: "Grecia" },
  { iata: "HER", city: "Heraclión", name: "Nikos Kazantzakis", country: "Grecia" },
  { iata: "JTR", city: "Santorini", name: "Santorini Thira", country: "Grecia" },
  { iata: "JMK", city: "Mykonos", name: "Mykonos Airport", country: "Grecia" },
  { iata: "CFU", city: "Corfú", name: "Ioannis Kapodistrias", country: "Grecia" },
  { iata: "RHO", city: "Rodas", name: "Diagoras Airport", country: "Grecia" },
  { iata: "SKG", city: "Tesalónica", name: "Macedonia Intl", country: "Grecia" },
  // ── TURQUÍA ──
  { iata: "IST", city: "Estambul", name: "Istanbul Airport", country: "Turquía" },
  { iata: "SAW", city: "Estambul", name: "Sabiha Gökçen Intl", country: "Turquía" },
  { iata: "AYT", city: "Antalya", name: "Antalya Intl", country: "Turquía" },
  // ── RUSIA ──
  { iata: "SVO", city: "Moscú", name: "Sheremetyevo Intl", country: "Rusia" },
  { iata: "LED", city: "San Petersburgo", name: "Pulkovo Intl", country: "Rusia" },
  // ── EMIRATOS ÁRABES ──
  { iata: "DXB", city: "Dubái", name: "Dubai Intl", country: "Emiratos Árabes" },
  { iata: "AUH", city: "Abu Dhabi", name: "Abu Dhabi Intl", country: "Emiratos Árabes" },
  // ── QATAR ──
  { iata: "DOH", city: "Doha", name: "Hamad Intl", country: "Qatar" },
  // ── ARABIA SAUDITA ──
  { iata: "RUH", city: "Riad", name: "King Khalid Intl", country: "Arabia Saudita" },
  { iata: "JED", city: "Jeddah", name: "King Abdulaziz Intl", country: "Arabia Saudita" },
  // ── ISRAEL ──
  { iata: "TLV", city: "Tel Aviv", name: "Ben Gurion Intl", country: "Israel" },
  // ── EGIPTO ──
  { iata: "CAI", city: "El Cairo", name: "Cairo Intl", country: "Egipto" },
  { iata: "HRG", city: "Hurghada", name: "Hurghada Intl", country: "Egipto" },
  { iata: "SSH", city: "Sharm el-Sheikh", name: "Sharm el-Sheikh Intl", country: "Egipto" },
  // ── MARRUECOS ──
  { iata: "CMN", city: "Casablanca", name: "Mohammed V Intl", country: "Marruecos" },
  { iata: "RAK", city: "Marrakech", name: "Ménara Airport", country: "Marruecos" },
  // ── SUDÁFRICA ──
  { iata: "JNB", city: "Johannesburgo", name: "OR Tambo Intl", country: "Sudáfrica" },
  { iata: "CPT", city: "Ciudad del Cabo", name: "Cape Town Intl", country: "Sudáfrica" },
  // ── KENIA ──
  { iata: "NBO", city: "Nairobi", name: "Jomo Kenyatta Intl", country: "Kenia" },
  // ── ETIOPÍA ──
  { iata: "ADD", city: "Adís Abeba", name: "Bole Intl", country: "Etiopía" },
  // ── TANZANIA ──
  { iata: "JRO", city: "Kilimanjaro", name: "Kilimanjaro Intl", country: "Tanzania" },
  // ── INDIA ──
  { iata: "DEL", city: "Nueva Delhi", name: "Indira Gandhi Intl", country: "India" },
  { iata: "BOM", city: "Bombay / Mumbai", name: "Chhatrapati Shivaji Maharaj Intl", country: "India" },
  { iata: "BLR", city: "Bangalore", name: "Kempegowda Intl", country: "India" },
  { iata: "MAA", city: "Chennai", name: "Chennai Intl", country: "India" },
  { iata: "HYD", city: "Hyderabad", name: "Rajiv Gandhi Intl", country: "India" },
  { iata: "GOI", city: "Goa", name: "Dabolim Airport", country: "India" },
  { iata: "COK", city: "Kochi", name: "Cochin Intl", country: "India" },
  // ── CHINA ──
  { iata: "PEK", city: "Pekín / Beijing", name: "Capital Intl", country: "China" },
  { iata: "PKX", city: "Pekín / Beijing", name: "Daxing Intl", country: "China" },
  { iata: "PVG", city: "Shanghái", name: "Pudong Intl", country: "China" },
  { iata: "SHA", city: "Shanghái", name: "Hongqiao Intl", country: "China" },
  { iata: "CAN", city: "Guangzhou", name: "Baiyun Intl", country: "China" },
  { iata: "CTU", city: "Chengdu", name: "Tianfu Intl", country: "China" },
  { iata: "SZX", city: "Shenzhen", name: "Bao'an Intl", country: "China" },
  // ── JAPÓN ──
  { iata: "NRT", city: "Tokio", name: "Narita Intl", country: "Japón" },
  { iata: "HND", city: "Tokio", name: "Haneda Intl", country: "Japón" },
  { iata: "KIX", city: "Osaka", name: "Kansai Intl", country: "Japón" },
  { iata: "ITM", city: "Osaka", name: "Itami Airport", country: "Japón" },
  { iata: "CTS", city: "Sapporo", name: "New Chitose Airport", country: "Japón" },
  { iata: "FUK", city: "Fukuoka", name: "Fukuoka Airport", country: "Japón" },
  { iata: "NGO", city: "Nagoya", name: "Chubu Centrair Intl", country: "Japón" },
  { iata: "OKA", city: "Okinawa", name: "Naha Airport", country: "Japón" },
  // ── COREA DEL SUR ──
  { iata: "ICN", city: "Seúl", name: "Incheon Intl", country: "Corea del Sur" },
  { iata: "GMP", city: "Seúl", name: "Gimpo Intl", country: "Corea del Sur" },
  { iata: "PUS", city: "Busan", name: "Gimhae Intl", country: "Corea del Sur" },
  // ── HONG KONG ──
  { iata: "HKG", city: "Hong Kong", name: "Hong Kong Intl", country: "Hong Kong" },
  // ── TAIWÁN ──
  { iata: "TPE", city: "Taipei", name: "Taiwan Taoyuan Intl", country: "Taiwán" },
  // ── TAILANDIA ──
  { iata: "BKK", city: "Bangkok", name: "Suvarnabhumi Intl", country: "Tailandia" },
  { iata: "DMK", city: "Bangkok", name: "Don Mueang Intl", country: "Tailandia" },
  { iata: "HKT", city: "Phuket", name: "Phuket Intl", country: "Tailandia" },
  { iata: "CNX", city: "Chiang Mai", name: "Chiang Mai Intl", country: "Tailandia" },
  { iata: "USM", city: "Koh Samui", name: "Samui Airport", country: "Tailandia" },
  // ── VIETNAM ──
  { iata: "HAN", city: "Hanói", name: "Noi Bai Intl", country: "Vietnam" },
  { iata: "SGN", city: "Ho Chi Minh City", name: "Tan Son Nhat Intl", country: "Vietnam" },
  { iata: "DAD", city: "Da Nang", name: "Da Nang Intl", country: "Vietnam" },
  // ── INDONESIA ──
  { iata: "CGK", city: "Yakarta", name: "Soekarno-Hatta Intl", country: "Indonesia" },
  { iata: "DPS", city: "Bali", name: "Ngurah Rai Intl", country: "Indonesia" },
  // ── MALASIA ──
  { iata: "KUL", city: "Kuala Lumpur", name: "KL International Airport", country: "Malasia" },
  // ── SINGAPUR ──
  { iata: "SIN", city: "Singapur", name: "Changi Intl", country: "Singapur" },
  // ── FILIPINAS ──
  { iata: "MNL", city: "Manila", name: "Ninoy Aquino Intl", country: "Filipinas" },
  { iata: "CEB", city: "Cebú", name: "Mactan-Cebu Intl", country: "Filipinas" },
  // ── CAMBOYA ──
  { iata: "REP", city: "Siem Riep", name: "Siem Reap Intl", country: "Camboya" },
  { iata: "PNH", city: "Phnom Penh", name: "Phnom Penh Intl", country: "Camboya" },
  // ── NEPAL ──
  { iata: "KTM", city: "Katmandú", name: "Tribhuvan Intl", country: "Nepal" },
  // ── SRI LANKA ──
  { iata: "CMB", city: "Colombo", name: "Bandaranaike Intl", country: "Sri Lanka" },
  // ── MALDIVAS ──
  { iata: "MLE", city: "Malé", name: "Velana Intl", country: "Maldivas" },
  // ── AUSTRALIA ──
  { iata: "SYD", city: "Sídney", name: "Kingsford Smith Intl", country: "Australia" },
  { iata: "MEL", city: "Melbourne", name: "Melbourne Airport", country: "Australia" },
  { iata: "BNE", city: "Brisbane", name: "Brisbane Airport", country: "Australia" },
  { iata: "PER", city: "Perth", name: "Perth Airport", country: "Australia" },
  { iata: "ADL", city: "Adelaida", name: "Adelaide Airport", country: "Australia" },
  { iata: "OOL", city: "Gold Coast", name: "Gold Coast Airport", country: "Australia" },
  { iata: "CNS", city: "Cairns", name: "Cairns Airport", country: "Australia" },
  // ── NUEVA ZELANDA ──
  { iata: "AKL", city: "Auckland", name: "Auckland Intl", country: "Nueva Zelanda" },
  { iata: "WLG", city: "Wellington", name: "Wellington Intl", country: "Nueva Zelanda" },
  { iata: "CHC", city: "Christchurch", name: "Christchurch Intl", country: "Nueva Zelanda" },
  // ── ESCANDINAVIA ──
  { iata: "ARN", city: "Estocolmo", name: "Arlanda Intl", country: "Suecia" },
  { iata: "OSL", city: "Oslo", name: "Oslo Gardermoen", country: "Noruega" },
  { iata: "CPH", city: "Copenhague", name: "Copenhagen Intl", country: "Dinamarca" },
  { iata: "HEL", city: "Helsinki", name: "Helsinki-Vantaa", country: "Finlandia" },
  { iata: "RKV", city: "Reikiavik", name: "Reykjavik", country: "Islandia" },
  { iata: "KEF", city: "Reikiavik", name: "Keflavík Intl", country: "Islandia" },
  // ── EUROPA DEL ESTE ──
  { iata: "WAW", city: "Varsovia", name: "Chopin Airport", country: "Polonia" },
  { iata: "KRK", city: "Cracovia", name: "John Paul II Intl", country: "Polonia" },
  { iata: "BUD", city: "Budapest", name: "Budapest Liszt Ferenc Intl", country: "Hungría" },
  { iata: "PRG", city: "Praga", name: "Václav Havel Intl", country: "Rep. Checa" },
  { iata: "OTP", city: "Bucarest", name: "Henri Coandă Intl", country: "Rumanía" },
  { iata: "DBV", city: "Dubrovnik", name: "Dubrovnik Airport", country: "Croacia" },
  { iata: "SPU", city: "Split", name: "Split Airport", country: "Croacia" },
  { iata: "ZAG", city: "Zagreb", name: "Franjo Tuđman Intl", country: "Croacia" },
  // ── MAURICIO / SEYCHELLES / FIYI ──
  { iata: "MRU", city: "Port Louis", name: "Sir Seewoosagur Ramgoolam Intl", country: "Mauricio" },
  { iata: "SEZ", city: "Mahé", name: "Seychelles Intl", country: "Seychelles" },
  { iata: "NAN", city: "Nadi", name: "Nadi Intl", country: "Fiyi" },
];

export function searchAirports(query: string): Airport[] {
  if (!query || query.length < 2) return [];
  const q = query.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  return AIRPORTS.filter(a => {
    const city = a.city.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const country = a.country.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const name = a.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    return (
      a.iata.toLowerCase().includes(q) ||
      city.includes(q) ||
      country.includes(q) ||
      name.includes(q)
    );
  }).slice(0, 8);
}

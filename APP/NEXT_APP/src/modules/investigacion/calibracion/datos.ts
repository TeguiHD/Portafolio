/** Comunas para las preguntas de /investigacion/calibracion: nombre, habitantes (Censo 2017), superficie en km², latitud del centro y región. Salen de las del juego «Comuna», sin los mapas. */
export interface Comuna { nombre: string; habitantes: number; km2: number; latitud: number; region: number }
const FILAS = `Iquique|191468|2288|-20.93|1
Alto Hospicio|108375|573|-20.19|1
Pozo Almonte|15711|13762|-20.77|1
Camiña|1250|2198|-19.37|1
Colchane|1728|4005|-19.36|1
Huara|2730|10469|-19.6|1
Pica|9296|8979|-20.48|1
Antofagasta|361873|30625|-24.28|2
Mejillones|13467|3562|-22.95|2
Sierra Gorda|10186|12863|-23.26|2
Taltal|13317|20338|-25.31|2
Calama|165731|15529|-22.17|2
Ollagüe|321|2915|-21.46|2
San Pedro de Atacama|10996|23577|-23.41|2
Tocopilla|25186|4025|-22.0|2
María Elena|6457|12420|-22.09|2
Copiapó|153937|17726|-27.32|3
Caldera|17662|3668|-27.14|3
Tierra Amarilla|14019|11227|-27.86|3
Chañaral|12219|5757|-26.37|3
Diego de Almagro|13925|18943|-26.23|3
Vallenar|51917|7201|-28.59|3
Alto del Carmen|5299|6139|-28.99|3
Freirina|7041|3213|-28.81|3
Huasco|10149|1595|-28.25|3
La Serena|221054|1895|-29.79|4
Coquimbo|227730|1420|-30.23|4
Andacollo|11044|513|-30.26|4
La Higuera|4241|4146|-29.38|4
Paihuano|4497|1509|-30.23|4
Vicuña|27771|7554|-29.89|4
Illapel|30848|2619|-31.55|4
Canela|9093|2187|-31.4|4
Los Vilos|21382|1851|-31.98|4
Salamanca|29347|3432|-31.89|4
Ovalle|111272|3535|-30.67|4
Combarbalá|13322|2288|-31.15|4
Monte Patria|30751|4195|-30.83|4
Punitaqui|10956|1089|-30.95|4
Río Hurtado|4278|2197|-30.43|4
Valparaíso|296655|319|-33.13|5
Casablanca|26867|950|-33.32|5
Concón|42152|76|-32.95|5
Juan Fernández|926|103|-33.77|5
Puchuncaví|18546|299|-32.74|5
Quintero|31923|146|-32.84|5
Viña del Mar|334248|120|-33.03|5
Isla de Pascua|7750|164|-27.12|5
Los Andes|66708|1230|-32.95|5
Calle Larga|14832|321|-32.95|5
Rinconada|10207|123|-32.88|5
San Esteban|18855|1369|-32.69|5
La Ligua|35390|1160|-32.35|5
Cabildo|19388|1451|-32.42|5
Papudo|6356|166|-32.48|5
Petorca|9826|1511|-32.19|5
Zapallar|7339|288|-32.59|5
Quillota|90517|300|-32.9|5
La Calera|50554|59|-32.79|5
Hijuelas|17988|268|-32.87|5
La Cruz|22098|78|-32.83|5
Nogales|22120|404|-32.69|5
San Antonio|91350|397|-33.66|5
Algarrobo|13817|175|-33.33|5
Cartagena|22738|243|-33.53|5
El Quisco|15955|50|-33.41|5
El Tabo|13286|99|-33.48|5
Santo Domingo|10900|529|-33.81|5
San Felipe|76844|186|-32.74|5
Catemu|13998|360|-32.71|5
Llay-Llay|24608|348|-32.89|5
Panquehue|7273|121|-32.79|5
Putaendo|16754|1446|-32.48|5
Santa María|15241|165|-32.69|5
Quilpué|151708|534|-33.15|5
Limache|46121|294|-33.03|5
Olmué|17516|230|-33.03|5
Villa Alemana|126548|96|-33.07|5
Rancagua|241774|261|-34.13|6
Codegua|12988|284|-34.06|6
Coinco|7359|97|-34.28|6
Coltauco|19597|222|-34.26|6
Doñihue|20887|80|-34.2|6
Graneros|33437|112|-34.07|6
Las Cabras|24640|747|-34.16|6
Machalí|52505|2584|-34.32|6
Malloa|13407|219|-34.48|6
San Francisco de Mostazal|25343|523|-33.96|6
Olivar|13608|47|-34.21|6
Peumo|14313|154|-34.33|6
Pichidegua|19714|317|-34.37|6
Quinta de Tilcoco|13002|86|-34.36|6
Rengo|58825|582|-34.45|6
Requínoa|27968|671|-34.34|6
San Vicente de Tagua Tagua|46766|482|-34.48|6
Pichilemu|16394|712|-34.38|6
La Estrella|3041|431|-34.22|6
Litueche|6294|616|-34.11|6
Marchigüe|7308|655|-34.37|6
Navidad|6641|297|-34.01|6
Paredones|6188|571|-34.67|6
San Fernando|73973|2312|-34.74|6
Chépica|15037|476|-34.79|6
Chimbarongo|35399|506|-34.75|6
Lolol|6811|594|-34.77|6
Nancagua|17833|151|-34.67|6
Palmilla|12482|234|-34.53|6
Peralillo|11007|281|-34.47|6
Placilla|8738|144|-34.62|6
Pumanque|3421|439|-34.6|6
Santa Cruz|37855|392|-34.64|6
Talca|220357|231|-35.43|7
Constitución|46068|1326|-35.36|7
Curepto|9448|1063|-35.13|7
Empedrado|4142|565|-35.61|7
Maule|49721|242|-35.51|7
Pelarco|8422|329|-35.38|7
Pencahue|8245|951|-35.33|7
Río Claro|13906|431|-35.26|7
San Clemente|43269|4480|-35.71|7
San Rafael|9191|261|-35.3|7
Cauquenes|40441|2115|-35.97|7
Chanco|8928|525|-35.7|7
Pelluhue|7571|368|-35.91|7
Curicó|149136|1327|-35.2|7
Hualañé|9657|629|-34.95|7
Licantén|6653|271|-34.97|7
Molina|45976|1512|-35.35|7
Rauco|10484|308|-34.94|7
Romeral|15187|1596|-35.07|7
Sagrada Familia|18544|545|-35.1|7
Teno|28921|617|-34.89|7
Vichuquén|4322|449|-34.84|7
Linares|93602|1460|-35.96|7
Colbún|20765|2913|-36.08|7
Longaví|30534|1448|-36.11|7
Parral|41637|1630|-36.26|7
Retiro|19974|821|-36.0|7
San Javier|45547|1303|-35.63|7
Villa Alegre|16221|189|-35.69|7
Yerbas Buenas|18081|258|-35.69|7
Concepción|223574|215|-36.83|8
Coronel|116262|272|-37.01|8
Chiguayante|85938|63|-36.9|8
Florida|10624|602|-36.82|8
Hualqui|24333|531|-37.05|8
Lota|43535|114|-37.12|8
Penco|47367|107|-36.75|8
San Pedro de la Paz|131808|91|-36.89|8
Santa Juana|13749|775|-37.28|8
Talcahuano|151749|92|-36.72|8
Tomé|54946|493|-36.62|8
Hualpén|91773|45|-36.78|8
Lebu|25522|557|-37.61|8
Arauco|36257|952|-37.29|8
Cañete|34537|1082|-37.87|8
Contulmo|6031|637|-38.05|8
Curanilahue|32288|997|-37.48|8
Los Álamos|21035|598|-37.67|8
Tirúa|10417|623|-38.3|8
Los Ángeles|202331|1741|-37.41|8
Antuco|4073|1946|-37.33|8
Cabrero|28573|654|-37.06|8
Laja|22389|342|-37.31|8
Mulchén|29627|1908|-37.84|8
Nacimiento|26315|902|-37.48|8
Negrete|9737|154|-37.61|8
Quilaco|3988|1120|-37.96|8
Quilleco|9587|1116|-37.44|8
San Rosendo|3412|92|-37.21|8
Santa Bárbara|13773|1244|-37.62|8
Tucapel|14134|906|-37.23|8
Yumbel|21198|725|-37.09|8
Alto Biobío|5923|2113|-37.87|8
Temuco|282415|463|-38.67|9
Carahue|24533|1328|-38.61|9
Cunco|17526|1880|-38.98|9
Curarrehue|7489|1158|-39.34|9
Freire|24606|870|-38.95|9
Galvarino|11996|565|-38.45|9
Gorbea|14414|687|-39.17|9
Lautaro|38013|902|-38.54|9
Loncoche|23612|967|-39.36|9
Melipeuco|6138|1101|-38.83|9
Nueva Imperial|32510|725|-38.75|9
Padre Las Casas|76126|461|-38.8|9
Perquenco|6905|329|-38.43|9
Pitrufquén|24837|574|-39.08|9
Pucón|28523|1241|-39.27|9
Saavedra|12450|388|-38.83|9
Teodoro Schmidt|15045|650|-39.01|9
Toltén|9722|845|-39.22|9
Vilcún|28151|1407|-38.7|9
Villarrica|55478|1284|-39.3|9
Cholchol|11611|428|-38.58|9
Angol|53262|1189|-37.77|9
Collipulli|24598|1300|-38.03|9
Curacautín|17413|1650|-38.43|9
Ercilla|7733|496|-38.08|9
Lonquimay|10251|3911|-38.48|9
Los Sauces|7265|845|-37.98|9
Lumaco|9548|1103|-38.29|9
Purén|11779|461|-38.01|9
Renaico|10250|264|-37.72|9
Traiguén|18843|893|-38.25|9
Victoria|34182|1253|-38.28|9
Puerto Montt|245902|1663|-41.49|10
Calbuco|33985|584|-41.7|10
Cochamó|4023|3908|-41.77|10
Fresia|12261|1268|-41.15|10
Frutillar|18428|824|-41.09|10
Los Muermos|17068|1214|-41.4|10
Llanquihue|17591|431|-41.24|10
Maullín|14216|802|-41.65|10
Puerto Varas|44578|3992|-41.19|10
Castro|43807|464|-42.46|10
Ancud|38991|1730|-42.02|10
Chonchi|14858|1357|-42.68|10
Curaco de Vélez|3829|79|-42.43|10
Dalcahue|13762|1222|-42.31|10
Puqueldón|3921|96|-42.63|10
Queilén|5385|328|-42.82|10
Quellón|27192|3319|-43.11|10
Quemchi|8352|437|-42.15|10
Quinchao|8088|157|-42.51|10
Osorno|161460|950|-40.61|10
Puerto Octay|8999|1784|-40.93|10
Purranque|20369|1442|-40.94|10
Puyehue|11667|1633|-40.73|10
Río Negro|14085|1260|-40.77|10
San Juan de la Costa|7512|1510|-40.51|10
San Pablo|10030|624|-40.43|10
Chaitén|5071|8250|-43.1|10
Futaleufú|2623|1228|-43.18|10
Hualaihué|8944|2875|-42.18|10
Palena|1711|2638|-43.68|10
Coyhaique|57818|7224|-45.55|11
Lago Verde|852|5398|-44.49|11
Aysén|23959|29778|-46.09|11
Cisnes|6517|15282|-44.36|11
Guaitecas|1843|621|-43.86|11
Cochrane|3490|8570|-47.36|11
O'Higgins|625|7726|-48.47|11
Tortel|523|19949|-47.94|11
Chile Chico|4865|5702|-46.77|11
Río Ibáñez|2666|5953|-46.3|11
Punta Arenas|131592|17524|-53.4|12
Laguna Blanca|274|3446|-52.33|12
Río Verde|617|9059|-53.01|12
San Gregorio|799|6650|-52.32|12
Cabo de Hornos|2063|15572|-54.7|12
Porvenir|6801|7261|-53.3|12
Primavera|1158|4249|-52.8|12
Timaukel|405|10843|-54.2|12
Natales|21477|47974|-50.37|12
Torres del Paine|1209|6463|-51.05|12
Santiago|404495|23|-33.45|13
Cerrillos|80832|17|-33.5|13
Cerro Navia|132622|11|-33.42|13
Conchalí|126955|11|-33.38|13
El Bosque|162505|14|-33.56|13
Estación Central|147041|14|-33.46|13
Huechuraba|98671|45|-33.36|13
Independencia|100281|7|-33.41|13
La Cisterna|90119|10|-33.53|13
La Florida|366916|71|-33.53|13
La Granja|116571|10|-33.54|13
La Pintana|177335|30|-33.59|13
La Reina|92787|23|-33.45|13
Las Condes|294838|99|-33.42|13
Lo Barnechea|105833|1019|-33.3|13
Lo Espejo|98804|8|-33.52|13
Lo Prado|96249|7|-33.45|13
Macul|116534|13|-33.49|13
Maipú|521627|137|-33.51|13
Ñuñoa|208237|17|-33.46|13
Pedro Aguirre Cerda|101174|9|-33.49|13
Peñalolén|241599|53|-33.48|13
Providencia|142079|14|-33.43|13
Pudahuel|230293|197|-33.42|13
Quilicura|210410|57|-33.35|13
Quinta Normal|110026|12|-33.43|13
Recoleta|157851|16|-33.41|13
Renca|147151|24|-33.4|13
San Joaquín|94492|10|-33.5|13
San Miguel|107954|10|-33.5|13
San Ramón|82900|6|-33.54|13
Vitacura|85384|28|-33.38|13
Puente Alto|568106|88|-33.59|13
Pirque|26521|443|-33.72|13
San José de Maipo|18189|4965|-33.7|13
Colina|146207|967|-33.13|13
Lampa|102034|448|-33.28|13
Til Til|19312|652|-33.06|13
San Bernardo|301313|152|-33.63|13
Buin|96614|217|-33.75|13
Calera de Tango|25392|73|-33.62|13
Paine|72759|675|-33.86|13
Melipilla|123627|1347|-33.74|13
Alhué|6444|841|-34.04|13
Curacaví|32579|691|-33.37|13
María Pinto|13590|393|-33.5|13
San Pedro|9726|784|-33.93|13
Talagante|74237|126|-33.68|13
El Monte|35923|114|-33.67|13
Isla de Maipo|36219|189|-33.75|13
Padre Hurtado|63250|81|-33.56|13
Peñaflor|90201|69|-33.61|13
Valdivia|166080|959|-39.85|14
Corral|5302|716|-40.0|14
Lanco|16752|529|-39.51|14
Los Lagos|19634|1780|-39.88|14
Máfil|7095|575|-39.69|14
Mariquina|21278|1289|-39.51|14
Paillaco|20188|897|-40.07|14
Panguipulli|34539|3277|-39.72|14
La Unión|38036|2119|-40.2|14
Futrono|14665|2093|-40.12|14
Lago Ranco|9896|1734|-40.37|14
Río Bueno|31372|2163|-40.5|14
Arica|221364|4789|-18.53|15
Camarones|1255|3930|-18.94|15
Putre|2765|5881|-18.43|15
General Lagos|684|2253|-17.83|15
Chillán|184739|472|-36.62|16
Bulnes|21493|424|-36.79|16
Chillán Viejo|30907|262|-36.68|16
El Carmen|12044|663|-36.92|16
Pemuco|8448|559|-36.98|16
Pinto|10827|1098|-36.92|16
Quillón|17485|404|-36.82|16
San Ignacio|16079|360|-36.82|16
Yungay|17787|820|-37.1|16
Quirihue|11594|581|-36.24|16
Cobquecura|5012|573|-36.18|16
Coelemu|15995|342|-36.51|16
Ninhue|5213|401|-36.36|16
Portezuelo|4862|287|-36.55|16
Ránquil|5755|247|-36.64|16
Trehuaco|5401|311|-36.43|16
San Carlos|53024|872|-36.39|16
Coihueco|26881|1762|-36.7|16
Ñiquén|11152|491|-36.3|16
San Fabián|4308|1534|-36.58|16
San Nicolás|11603|564|-36.48|16`;
export const COMUNAS: Comuna[] = FILAS.split("\n").map((f) => { const [nombre, h, a, y, r] = f.split("|"); return { nombre, habitantes: +h, km2: +a, latitud: +y, region: +r }; });

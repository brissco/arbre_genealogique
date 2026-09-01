-- =============================================================================
-- Saisie de l'arbre de la famille MENMAFEU TCHAYA
-- Chefferies de Bangoulap, Bahoc et Bangwa (Ouest-Cameroun)
--
-- 152 personnes, 202 liens de filiation, 21 liens de mariage.
-- Transcrit depuis « ARBRE GÉNÉALOGIQUE.doc » (9 pages).
--
-- À exécuter UNE FOIS dans le SQL editor de Supabase, après le bootstrap du
-- super admin. Le script tourne en tant que `postgres`, donc hors RLS.
--
-- -----------------------------------------------------------------------------
-- CHOIX DE SAISIE — à connaître avant d'exécuter
-- -----------------------------------------------------------------------------
-- * Les identifiants sont dérivés d'un code lisible (md5), donc stables : le
--   script échoue proprement sur violation de clé primaire si on le rejoue.
--
-- * Le nom complet va dans `first_name`, `last_name` reste vide. Découper
--   « MAFEUN KETSIAKMEN » supposerait de savoir que MAFEUN est un titre
--   traditionnel et non un prénom — à trancher fiche par fiche dans l'app.
--
-- * Le genre n'est renseigné que lorsque la source le donne : titre de chef,
--   mention « marié à » / « épouse de », ou prénom chrétien non ambigu.
--   Sinon il reste vide plutôt que deviné.
--
-- * Les variantes d'orthographe de la source (MAFEUN/MANFEUN,
--   KETSIAKMEN/KESTSIA NKMEN, MENMAFEUN/MENMANFEUN/MENMAMFEUN) sont
--   harmonisées, et signalées dans la biographie de la fiche concernée.
--
-- * Les homonymes sont créés comme des personnes DISTINCTES, chacune avec une
--   note renvoyant à son homonyme : DJAGOU, TCHANA, MBATCHOU, TCHANTCHOU,
--   MOISE TCHOUMWA, MBOUKA TOUNOUNKEU, MANFEUN WANDJA. La coutume de reprise
--   du nom d'un ancêtre les rend nombreux.
--
-- * Les conjoints laissés en case vide sur le document ne donnent lieu à
--   aucune fiche : l'absence est notée en biographie de l'autre parent.
--
-- -----------------------------------------------------------------------------
-- DEUX ARBITRAGES, à revoir avec la famille
-- -----------------------------------------------------------------------------
-- 1. MENMANFEUN TCHAYA figure page 2 comme cinquième enfant de TCHANA, et
--    page 4 comme fils de MAFEUN KETSIAKMEN — elle-même fille de TCHANA. Les
--    deux lectures s'excluent. C'est la seconde qui est retenue, celle que les
--    pages 4 à 9 développent : il est donc saisi comme petit-fils de TCHANA.
--
-- 2. Les cinq enfants de MAFEUN TCHATAT (page 2) et ceux de TATHOU (page 5)
--    portent exactement les mêmes noms. Ils sont rattachés à MAFEUN TCHATAT,
--    et TATHOU reste sans descendance en attendant de savoir s'il s'agit de la
--    même personne.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Garde-fous
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from auth.users where email = lower('ngatchabrice03@gmail.com')) then
    raise exception 'Compte super admin introuvable — exécute d''abord scripts/bootstrap-super-admin.sql.';
  end if;

  if exists (select 1 from persons where id = md5('menmafeu-tchaya:tchana')::uuid) then
    raise exception 'La saisie a déjà été faite : TCHANA existe déjà.';
  end if;
end
$$;

-- -----------------------------------------------------------------------------
-- Les personnes
-- -----------------------------------------------------------------------------
insert into persons (id, first_name, gender, bio, created_by)
select
  md5('menmafeu-tchaya:' || d.code)::uuid,
  d.first_name,
  d.gender,
  d.bio,
  (select id from auth.users where email = lower('ngatchabrice03@gmail.com'))
from (values
  ('tchana', 'TCHANA', 'M', 'Chef Supérieur de Bangoulap. Souche de l''arbre. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('yangoh', 'MAFEUN YANGOH', 'F', 'Épouse de TCHANA. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('tchikahane', 'MANFEUN TCHIKAHANE', null, 'Enfant de TCHANA et MAFEUN YANGOH. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('ngafang', 'MBEU NGAFANG', null, 'Enfant de TCHANA et MAFEUN YANGOH. Annotation du document : « Madja, sort du mariage quand son frère devient Chef ». Le libellé est partiellement recouvert par une autre zone de texte dans le fichier Word d''origine — orthographe à vérifier. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('ketsiakmen', 'MAFEUN KETSIAKMEN', 'F', 'Fille de TCHANA et MAFEUN YANGOH, mariée à MFEUN KAMWA, Chef Supérieur de Bahoc. Graphie variante : « MANFEUN KESTSIA NKMEN » (page 4). Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 4.'),
  ('ngahane', 'NGAHANE', 'M', 'Fils de TCHANA et MAFEUN YANGOH, devenu à son tour Chef Supérieur de Bangoulap. Note voisine peu lisible sur le document : « NGATHA — TCHAMBA — NKUIKA Joseph ». Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('kamwa_chef', 'MFEUN KAMWA', 'M', 'Chef Supérieur de Bahoc, époux de MAFEUN KETSIAKMEN. Graphie variante : « MFEUN NKAMWA » (page 4). Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 4.'),
  ('ngami', 'MAFEUN NGAMI', 'F', 'Fille de MAFEUN KETSIAKMEN et MFEUN KAMWA. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('chef_bangwa', 'Chef Supérieur de Bangwa', 'M', 'Époux de MAFEUN NGAMI. Le document ne donne que son titre, pas son nom. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('tchouta', 'MENMAFEUN TCHOUTA', 'M', 'Fils de MAFEUN NGAMI et du Chef Supérieur de Bangwa. Conjointe non renseignée sur le document. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('magni_tchaa', 'MAGNI TCHA''A', null, 'Enfant de MENMAFEUN TCHOUTA. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('latnta', 'LATNTA', null, 'Enfant de MENMAFEUN TCHOUTA. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('manfeun_kamwa', 'MANFEUN KAMWA', 'F', 'Fille de MAFEUN KETSIAKMEN et MFEUN KAMWA. Conjoint non renseigné sur le document. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('mandja', 'NYABEYEU MABWE MANDJA', 'F', 'Dite « MADJA ». Fille de MANFEUN KAMWA. Tête de la branche I. Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 3.'),
  ('mbetga', 'NGOUMI MBETGA', 'M', 'Époux de NYABEYEU MABWE MANDJA. Graphie variante : « NGOUMI BETNGA » (page 3). Branche I. Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 3.'),
  ('julienne', 'TCHAMI JULIENNE', 'F', 'Branche I. Source : arbre manuscrit MENMAFEU TCHAYA, page 3.'),
  ('andrea', 'ANDREA NZOUATCH-EUP', null, 'Branche I. Source : arbre manuscrit MENMAFEU TCHAYA, page 3.'),
  ('nyamba', 'NYAMBA', null, 'Branche I. Source : arbre manuscrit MENMAFEU TCHAYA, page 3.'),
  ('tchatat', 'MAFEUN TCHATAT', 'F', 'Fille de MANFEUN KAMWA. Conjoint non renseigné. Le document attribue page 5 la même liste d''enfants à « TATHOU » : il pourrait s''agir de la même personne. Les cinq enfants sont rattachés ici en attendant vérification. Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 5.'),
  ('tchamba', 'TCHAMBA', null, 'Enfant de MAFEUN TCHATAT. Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 5.'),
  ('tchako', 'TCHAKO', null, 'Enfant de MAFEUN TCHATAT. Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 5.'),
  ('ngassa', 'ELISABETH NGASSA', 'F', 'Enfant de MAFEUN TCHATAT. Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 5.'),
  ('petnga', 'MENMAFEUN PETNGA', null, 'Enfant de MAFEUN TCHATAT. Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 5.'),
  ('nkuikeu', 'Pierre NKUIKEU', 'M', 'Enfant de MAFEUN TCHATAT. Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 5.'),
  ('ponkoua', 'PONKOUA', null, 'Enfant de MAFEUN KETSIAKMEN et MFEUN KAMWA. Aucun conjoint indiqué. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('manfeun_wandja', 'MANFEUN WANDJA', 'F', 'Fille de MAFEUN KETSIAKMEN et MFEUN KAMWA. Conjoint non renseigné. À ne pas confondre avec la MANFEUN WANDJA de la page 7, fille de MENMANFEUN TCHAYA et MINKEU NGAYO. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('mbiakop', 'MINKEU MBIAKOP', 'F', 'Fille de MANFEUN WANDJA. Conjoint non renseigné. Tête de la branche II, où elle est simplement nommée « MINKEU ». Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 3.'),
  ('ngaha_magweum', 'MAGWEUM NGAHA', null, 'Branche II. Source : arbre manuscrit MENMAFEU TCHAYA, page 3.'),
  ('ketcha', 'MAGNI KETCHA', null, 'Branche II. Source : arbre manuscrit MENMAFEU TCHAYA, page 3.'),
  ('tchoua_joseph', 'TCHOUA JOSEPH', 'M', 'Branche II. Source : arbre manuscrit MENMAFEU TCHAYA, page 3.'),
  ('tchantchou_b2', 'TCHANTCHOU', null, 'Branche II. Homonyme du TCHANTCHOU de la sous-branche 1 (page 5). Source : arbre manuscrit MENMAFEU TCHAYA, page 3.'),
  ('nganko', 'MENMAFEUN NGANKO', null, 'Enfant de MANFEUN WANDJA. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('tchamba_wandja', 'TCHAMBA MANFEUN WANDJA', 'M', 'Enfant de MANFEUN WANDJA. Épouse non renseignée. Tête de la branche III. Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 3.'),
  ('ngantcha_francois', 'NGANTCHA FRANCOIS', 'M', 'Branche III. Source : arbre manuscrit MENMAFEU TCHAYA, page 3.'),
  ('njeunji', 'NJEUNJI THRESE', 'F', 'Branche III. Source : arbre manuscrit MENMAFEU TCHAYA, page 3.'),
  ('fondja', 'FONDJA CECILE', 'F', 'Branche III. Source : arbre manuscrit MENMAFEU TCHAYA, page 3.'),
  ('fumba', 'FUMBA CATHERINE', 'F', 'Branche III. Source : arbre manuscrit MENMAFEU TCHAYA, page 3.'),
  ('mbaha', 'MBAHA HELENE', 'F', 'Branche III. Source : arbre manuscrit MENMAFEU TCHAYA, page 3.'),
  ('feumba', 'MANFEUN FEUMBA', 'F', 'Enfant de MANFEUN WANDJA. Conjoint non renseigné. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('tchaya_f', 'TCHAYA', null, 'Enfant de MANFEUN FEUMBA. Source : arbre manuscrit MENMAFEU TCHAYA, page 2.'),
  ('menmafeu', 'MENMANFEUN TCHAYA', 'M', 'Ancêtre éponyme de la famille. Fils de MAFEUN KETSIAKMEN et de MFEUN KAMWA, Chef Supérieur de Bahoc. Quatre épouses recensées : MABWE NGOUPNGANWKI et MABWE SHOUMTCHEUT (page 4), MABWE BACOP et MINKEU NGAYO (page 7) — le document ne les réunit jamais en un seul endroit, à confirmer auprès de la famille. Il apparaît aussi page 2 comme cinquième enfant de TCHANA ; c''est la lecture « petit-fils » qui est retenue ici, celle que les pages 4 à 9 développent. Graphies variantes : MENMAFEUN, MENMAMFEUN. Source : arbre manuscrit MENMAFEU TCHAYA, pages 2 et 4 à 9.'),
  ('ngoupnganwki', 'MABWE NGOUPNGANWKI', 'F', 'Première épouse de MENMANFEUN TCHAYA. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('shoumtcheut', 'MABWE SHOUMTCHEUT', 'F', 'Deuxième épouse de MENMANFEUN TCHAYA. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('bacop', 'MABWE BACOP', 'F', 'Troisième épouse de MENMANFEUN TCHAYA. Source : arbre manuscrit MENMAFEU TCHAYA, page 7.'),
  ('ngayo', 'MINKEU NGAYO', 'F', 'Quatrième épouse de MENMANFEUN TCHAYA. Source : arbre manuscrit MENMAFEU TCHAYA, page 7.'),
  ('ntchandji', 'NGANI NTCHANDJI', 'M', 'Fils de MENMANFEUN TCHAYA et MABWE NGOUPNGANWKI. Deux épouses : DJAGOU et MABWE KEITCATA. Source : arbre manuscrit MENMAFEU TCHAYA, pages 4 et 5.'),
  ('djagou_w', 'DJAGOU', 'F', 'Épouse de NGANI NTCHANDJI. Homonyme de l''enfant de SADRAK TOUNOUNKEU. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('keitcata', 'MABWE KEITCATA', 'F', 'Épouse de NGANI NTCHANDJI, mère de la ligne descendante principale. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('sadrak', 'SADRAK TOUNOUNKEU', 'M', 'Fils de NGANI NTCHANDJI et MABWE KEITCATA. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('nkoua', 'NKOUA RACHEL', 'F', 'Épouse de SADRAK TOUNOUNKEU. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('djagou_c', 'DJAGOU', null, 'Enfant de SADRAK TOUNOUNKEU et NKOUA RACHEL. Homonyme de l''épouse de NGANI NTCHANDJI — la coutume veut qu''un descendant reprenne le nom d''un ancêtre. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('tchakounte', 'TCHAKOUNTE', null, 'Enfant de SADRAK TOUNOUNKEU et NKOUA RACHEL. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('yatgwe', 'YATGWE', null, 'Enfant de NGANI NTCHANDJI et MABWE KEITCATA. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('tchana_c', 'TCHANA', null, 'Enfant de YATGWE. Homonyme du patriarche TCHANA, Chef Supérieur de Bangoulap. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('nguedi', 'NGUEDI MBA''GNIA', null, 'Enfant de MENMANFEUN TCHAYA et MABWE NGOUPNGANWKI. Annotation du document : « Célibataire ». Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('mbacoup_marie', 'MBACOUP MARIE', 'F', 'Fille de MENMANFEUN TCHAYA et MABWE NGOUPNGANWKI. Source : arbre manuscrit MENMAFEU TCHAYA, pages 4 et 6.'),
  ('mbouka1', 'MBOUKA TOUNOUNKEU', 'M', 'Époux de MBACOUP MARIE. La version détaillée page 6 le nomme « BAKA MBIANDA » — possible second nom de la même personne. Homonyme de l''époux de TANDJA. Source : arbre manuscrit MENMAFEU TCHAYA, pages 4 et 6.'),
  ('catherine_mbiakop', 'CATHERINE MBIAKOP', 'F', 'Fille de MBACOUP MARIE. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('tchaga_martin', 'TCHA''GA MARTIN', 'M', 'Époux de CATHERINE MBIAKOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('tchoukeu', 'TCHOUKEU E.', null, 'Enfant de CATHERINE MBIAKOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('nghaa', 'NGHA''A S.', null, 'Enfant de CATHERINE MBIAKOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('wandja_p', 'WANDJA P.', null, 'Enfant de CATHERINE MBIAKOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('tognia', 'TOGNIA Lucie', 'F', 'Enfant de CATHERINE MBIAKOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('ngafeu', 'NGAFEU', null, 'Enfant de CATHERINE MBIAKOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('ntchaaga', 'NTCHAA''ga', null, 'Enfant de CATHERINE MBIAKOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('mbatchou1', 'MBATCHOU', null, 'Enfant de CATHERINE MBIAKOP. Homonyme de l''enfant d''ELISABETH MBACOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('yikam', 'YIKAM LEVIS', 'M', 'Enfant de MBACOUP MARIE. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('nguehá', 'NGUE''HA EUG', null, 'Enfant de MBACOUP MARIE. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('ngo_nkwa', 'NGO NKWA', 'F', 'Fille de MENMANFEUN TCHAYA et MABWE NGOUPNGANWKI. Sous-branche « 1 ». Source : arbre manuscrit MENMAFEU TCHAYA, pages 4 et 5.'),
  ('ngali_wandja', 'NGALI WANDJA', 'M', 'Époux de NGO NKWA. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('tchantchou_sb1', 'TCHANTCHOU', null, 'Enfant de NGO NKWA. Homonyme du TCHANTCHOU de la branche II. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('wandja_sb1', 'WANDJA', null, 'Enfant de NGO NKWA. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('ngankwi', 'NGANKWI', null, 'Enfant de NGO NKWA. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('ngounkam', 'NGOUNKAM TCHOUA NGA4A', null, 'Enfant de MENMANFEUN TCHAYA et MABWE NGOUPNGANWKI. Aucun conjoint indiqué. Sous-branche « 2 ». Source : arbre manuscrit MENMAFEU TCHAYA, pages 4 et 5.'),
  ('tathou', 'TATHOU', null, 'Enfant de NGOUNKAM TCHOUA NGA4A. Le document lui attribue la même liste de cinq enfants qu''à MAFEUN TCHATAT (page 2) : il pourrait s''agir de la même personne. Ces enfants sont rattachés à MAFEUN TCHATAT en attendant vérification. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('tandja', 'TANDJA', 'F', 'Fille de MENMANFEUN TCHAYA et MABWE NGOUPNGANWKI. Sous-branche « 3 ». Source : arbre manuscrit MENMAFEU TCHAYA, pages 4 et 5.'),
  ('mbouka2', 'MBOUKA TOUNOUNKEU', 'M', 'Époux de TANDJA, nommé « BAKA MBIANDA » page 5. Homonyme de l''époux de MBACOUP MARIE — le document distingue bien deux hommes. Source : arbre manuscrit MENMAFEU TCHAYA, pages 4 et 5.'),
  ('moise_tchoumwa1', 'MOISE TCHOUMWA', 'M', 'Enfant de TANDJA. Homonyme de l''enfant de SA''NGAHA 1er. Source : arbre manuscrit MENMAFEU TCHAYA, page 5.'),
  ('sangaha1', 'SA''NGAHA 1er', 'M', 'Fils de MENMANFEUN TCHAYA et MABWE NGOUPNGANWKI. Deux épouses : MBEUNTCHA et NGABA. Sous-branche « 4 ». Source : arbre manuscrit MENMAFEU TCHAYA, pages 4 et 6.'),
  ('mbeuntcha', 'MBEUNTCHA', 'F', 'Première épouse de SA''NGAHA 1er. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('ngaba', 'NGABA', 'F', 'Seconde épouse de SA''NGAHA 1er. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('ntangnja', 'NTANGNJA', null, 'Enfant de SA''NGAHA 1er et MBEUNTCHA. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('moise_tchoumwa2', 'MOISE TCHOUMWA', 'M', 'Enfant de SA''NGAHA 1er et MBEUNTCHA. Homonyme de l''enfant de TANDJA. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('elisabeth_mbacop', 'ELISABETH MBACOP', 'F', 'Fille de SA''NGAHA 1er et MBEUNTCHA. Conjoint non renseigné. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('tchapga_moise', 'TCHAPGA MOISE', 'M', 'Enfant d''ELISABETH MBACOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('tchapda_suzanne', 'TCHAPDA SUZANNE', 'F', 'Enfant d''ELISABETH MBACOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('baka_mbianda', 'BAKA MBIA''NDA', null, 'Enfant d''ELISABETH MBACOP. Le document met ce nom entre parenthèses. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('moise_mbanda', 'MOISE MBA''NDA', 'M', 'Enfant d''ELISABETH MBACOP. Le document met ce nom entre parenthèses. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('mbatchou2', 'MBATCHOU', null, 'Enfant d''ELISABETH MBACOP. Annotation du document : décédé jeune. Homonyme de l''enfant de CATHERINE MBIAKOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('esther_nya', 'ESTHER NYA', 'F', 'Enfant d''ELISABETH MBACOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('tchitngia', 'TCHITNGIA MONIQUE', 'F', 'Enfant d''ELISABETH MBACOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('mbu_martin', 'MBU'' MBAKOPMFEUNSO'' MARTIN', 'M', 'Enfant d''ELISABETH MBACOP. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('jean_kamwa', 'JEAN KAMWA', 'M', 'Enfant de SA''NGAHA 1er et NGABA. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('kamtchoum', 'KAMTCHOUM CHRIST.', null, 'Enfant de SA''NGAHA 1er et NGABA. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('tchatap', 'TCHATAP FRANCOIS', 'M', 'Enfant de SA''NGAHA 1er et NGABA, dit « SA''NGAHA IIème » : il reprend le nom de son père selon la coutume. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('batochum', 'BATOCHUM', null, 'Enfant de SA''NGAHA 1er et NGABA. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('rebecca', 'Rebecca MBANTCHA', 'F', 'Enfant de SA''NGAHA 1er et NGABA. Source : arbre manuscrit MENMAFEU TCHAYA, page 6.'),
  ('wandja_joseph', 'WANDJA JOSEPH', 'M', 'Fils de MENMANFEUN TCHAYA et MABWE SHOUMTCHEUT. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('mbacop_honorine', 'MBACOP Honorine', 'F', 'Enfant de WANDJA JOSEPH. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('nyoya', 'NYOYA Emmanuel', 'M', 'Enfant de WANDJA JOSEPH. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('noukeu', 'NOUKEU Robert', 'M', 'Enfant de WANDJA JOSEPH. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('ngaha_jean', 'NGAHA Jean', 'M', 'Enfant de WANDJA JOSEPH. Le document le liste aussi isolément en bas de page. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('lucas_sandjo', 'LUCAS SANDJO', 'M', 'Fils de MENMANFEUN TCHAYA et MABWE SHOUMTCHEUT. Conjointe non nommée sur le document. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('ntchamba_zite', 'NTCHAMBA Zite', null, 'Enfant de LUCAS SANDJO. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('tounouomkeu', 'TOUNOUOMKEU', null, 'Enfant de LUCAS SANDJO. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('mbaagnia', 'MBA''A GNIA P.', null, 'Enfant de LUCAS SANDJO. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('ntoukam', 'NTOU''KAM GER.', null, 'Enfant de LUCAS SANDJO. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('assibeyi', 'ASSIBEYI THEO.', null, 'Enfant de LUCAS SANDJO. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('tchabewe', 'TCHABEWE G.', null, 'Enfant de LUCAS SANDJO. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('robert_ziki', 'ROBERT ZIKI', 'M', 'Fils de MENMANFEUN TCHAYA et MABWE SHOUMTCHEUT. Conjointe non nommée sur le document. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('nanseu', 'NANSEU Charles', 'M', 'Enfant de ROBERT ZIKI. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('boungang', 'BOUNGANG Jules', 'M', 'Enfant de ROBERT ZIKI. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('ngankui_marie', 'NGANKUI Marie', 'F', 'Enfant de ROBERT ZIKI. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('wandja_paul', 'WANDJA Paul', 'M', 'Enfant de ROBERT ZIKI. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('samen', 'SA''MEN Jean Beaudelaire', 'M', 'Enfant de ROBERT ZIKI. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('mbacop_flaure', 'MBACOP Flaure', 'F', 'Enfant de ROBERT ZIKI. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('tounoumkeu_vieny', 'TOU''NOUMKEU Vieny', null, 'Enfant de ROBERT ZIKI. Source : arbre manuscrit MENMAFEU TCHAYA, page 4.'),
  ('ngonkam', 'NGONKAM', null, 'Enfant de MENMANFEUN TCHAYA et MABWE BACOP. Conjoint non renseigné. Source : arbre manuscrit MENMAFEU TCHAYA, page 7.'),
  ('touateu', 'TOUATEU', null, 'Enfant de NGONKAM. Source : arbre manuscrit MENMAFEU TCHAYA, page 7.'),
  ('ndan_koua', 'NDA''N KOUA', null, 'Enfant de NGONKAM. Source : arbre manuscrit MENMAFEU TCHAYA, page 7.'),
  ('yomi', 'YOMI', null, 'Enfant de NGONKAM. Source : arbre manuscrit MENMAFEU TCHAYA, page 7.'),
  ('nyangnwa', 'NYANGNWA MOISE', 'M', 'Enfant de NGONKAM. Source : arbre manuscrit MENMAFEU TCHAYA, page 7.'),
  ('nde_nounjeu', 'NDE NOUNJEU', null, 'Enfant de NGONKAM. Source : arbre manuscrit MENMAFEU TCHAYA, page 7.'),
  ('manfeun_wandja2', 'MANFEUN WANDJA', 'F', 'Fille de MENMANFEUN TCHAYA et MINKEU NGAYO. Conjoint non renseigné. Homonyme de la MANFEUN WANDJA de la page 2, fille de MAFEUN KETSIAKMEN. Source : arbre manuscrit MENMAFEU TCHAYA, page 7.'),
  ('pauline', 'PAULINE TCHABWO', 'F', 'Enfant de MANFEUN WANDJA. Source : arbre manuscrit MENMAFEU TCHAYA, page 7.'),
  ('ndjassu', 'NDJASSU DENJUUME', null, 'Enfant de MANFEUN WANDJA. Source : arbre manuscrit MENMAFEU TCHAYA, page 7.'),
  ('njeunga', 'NJEUNGA', null, 'Enfant de MANFEUN WANDJA. Annotation du document : « Mort de chute de palmier ». Source : arbre manuscrit MENMAFEU TCHAYA, page 7.'),
  ('faleu', 'FALEU MENMAMFEUN TCHAYA IIème', 'M', 'Fils de MENMANFEUN TCHAYA et MINKEU NGAYO. Reprend le nom de l''ancêtre selon la coutume. Quatre épouses recensées : MAGNI YAMBA et NGO NYA NTANG-NOU (page 8), NGOU ZOUA NYATO et NGOUNA NOUTCHA (page 9). Le document présente sa branche deux fois, pages 8 et 9, avec des noms d''épouses légèrement différents : ces quatre unions pourraient n''en être que deux, à vérifier auprès de la famille. Source : arbre manuscrit MENMAFEU TCHAYA, pages 7 à 9.'),
  ('yamba', 'MAGNI YAMBA', 'F', 'Épouse de FALEU MENMAMFEUN TCHAYA IIème. Source : arbre manuscrit MENMAFEU TCHAYA, page 8.'),
  ('ntangnou', 'NGO NYA NTANG-NOU', 'F', 'Épouse de FALEU MENMAMFEUN TCHAYA IIème. Aussi orthographiée « NGO NYA NTANG-NDU ». Source : arbre manuscrit MENMAFEU TCHAYA, page 8.'),
  ('nyato', 'NGOU ZOUA NYATO', 'F', 'Épouse de FALEU MENMAMFEUN TCHAYA IIème (page 9). Pourrait désigner la même personne que MAGNI YAMBA, la page 9 reprenant la même branche sous d''autres noms. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.'),
  ('noutcha', 'NGOUNA NOUTCHA', 'F', 'Épouse de FALEU MENMAMFEUN TCHAYA IIème (page 9). Pourrait désigner la même personne que NGO NYA NTANG-NOU. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.'),
  ('wandja_sarah', 'WANDJA SARAH', 'F', 'Enfant de FALEU et MAGNI YAMBA. Source : arbre manuscrit MENMAFEU TCHAYA, page 8.'),
  ('tagni', 'TAGNI THAYA JOSEPH', 'M', 'Enfant de FALEU et MAGNI YAMBA. Source : arbre manuscrit MENMAFEU TCHAYA, page 8.'),
  ('ngantcha_mbatkam', 'NGANTCHA MBATKAM JEAN-P.', 'M', 'Enfant de FALEU et MAGNI YAMBA. Source : arbre manuscrit MENMAFEU TCHAYA, page 8.'),
  ('yomi_marthe', 'YOMI MARTHE', 'F', 'Enfant de FALEU et MAGNI YAMBA. Source : arbre manuscrit MENMAFEU TCHAYA, page 8.'),
  ('bakop_francois', 'BAKOP FRANCOIS', 'M', 'Enfant de FALEU et MAGNI YAMBA. Un sixième enfant figure sur le document dans une case laissée vide. Source : arbre manuscrit MENMAFEU TCHAYA, page 8.'),
  ('minkeu_djacheun', 'MINKEU DJACHEUN ELISABETH', 'F', 'Enfant de FALEU et NGO NYA NTANG-NOU. Source : arbre manuscrit MENMAFEU TCHAYA, page 8.'),
  ('djamfa', 'DJAMFA MARTHE', 'F', 'Enfant de FALEU et NGO NYA NTANG-NOU. Source : arbre manuscrit MENMAFEU TCHAYA, page 8.'),
  ('ndzigna', 'NDZIGNA TODIANG ANNE', 'F', 'Enfant de FALEU et NGO NYA NTANG-NOU. Source : arbre manuscrit MENMAFEU TCHAYA, page 8.'),
  ('kouamen', 'KOUAMEN JEAN', 'M', 'Enfant de FALEU et NGO NYA NTANG-NOU. Source : arbre manuscrit MENMAFEU TCHAYA, page 8.'),
  ('maria_wandja', 'MARIA WANDJA', 'F', 'Enfant de FALEU et NGOU ZOUA NYATO. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.'),
  ('lydia', 'LYDIA NGAYO', 'F', 'Enfant de FALEU et NGOU ZOUA NYATO. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.'),
  ('helene_nkuinze', 'HELENE NKUINZE', 'F', 'Enfant de FALEU et NGOU ZOUA NYATO. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.'),
  ('frida', 'FRIDA KKE''I', 'F', 'Enfant de FALEU et NGOU ZOUA NYATO. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.'),
  ('charlotte', 'CHARLOTTE NKUINDJA', 'F', 'Enfant de FALEU et NGOU ZOUA NYATO. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.'),
  ('alice', 'ALICE NANA', 'F', 'Enfant de FALEU et NGOUNA NOUTCHA. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.'),
  ('julienne_tchatat', 'JULIENNE TCHATAT', 'F', 'Enfant de FALEU et NGOUNA NOUTCHA. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.'),
  ('ketsikmen_elie', 'KETSIKMEN ELIE', 'M', 'Enfant de FALEU et NGOUNA NOUTCHA. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.'),
  ('moise_djacheun', 'MOISE DJACHEUN', 'M', 'Enfant de FALEU et NGOUNA NOUTCHA. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.'),
  ('christina', 'CHRISTINA YAMBA', 'F', 'Enfant de FALEU et NGOUNA NOUTCHA. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.'),
  ('rose', 'ROSE TCHADJET', 'F', 'Enfant de FALEU et NGOUNA NOUTCHA. Source : arbre manuscrit MENMAFEU TCHAYA, page 9.')
) as d(code, first_name, gender, bio);

-- -----------------------------------------------------------------------------
-- Les liens
-- Pour 'parent', la première colonne est le PARENT ; pour 'spouse', la relation
-- est symétrique et une seule ligne suffit.
-- -----------------------------------------------------------------------------
insert into relationships (person_id, related_person_id, type)
select
  md5('menmafeu-tchaya:' || l.a)::uuid,
  md5('menmafeu-tchaya:' || l.b)::uuid,
  l.type::relationship_type
from (values
  ('tchana', 'yangoh', 'spouse'),
  ('ketsiakmen', 'kamwa_chef', 'spouse'),
  ('ngami', 'chef_bangwa', 'spouse'),
  ('mandja', 'mbetga', 'spouse'),
  ('menmafeu', 'ngoupnganwki', 'spouse'),
  ('menmafeu', 'shoumtcheut', 'spouse'),
  ('menmafeu', 'bacop', 'spouse'),
  ('menmafeu', 'ngayo', 'spouse'),
  ('ntchandji', 'djagou_w', 'spouse'),
  ('ntchandji', 'keitcata', 'spouse'),
  ('sadrak', 'nkoua', 'spouse'),
  ('mbacoup_marie', 'mbouka1', 'spouse'),
  ('catherine_mbiakop', 'tchaga_martin', 'spouse'),
  ('ngo_nkwa', 'ngali_wandja', 'spouse'),
  ('tandja', 'mbouka2', 'spouse'),
  ('sangaha1', 'mbeuntcha', 'spouse'),
  ('sangaha1', 'ngaba', 'spouse'),
  ('faleu', 'yamba', 'spouse'),
  ('faleu', 'ntangnou', 'spouse'),
  ('faleu', 'nyato', 'spouse'),
  ('faleu', 'noutcha', 'spouse'),
  ('tchana', 'tchikahane', 'parent'),
  ('tchana', 'ngafang', 'parent'),
  ('tchana', 'ketsiakmen', 'parent'),
  ('tchana', 'ngahane', 'parent'),
  ('yangoh', 'tchikahane', 'parent'),
  ('yangoh', 'ngafang', 'parent'),
  ('yangoh', 'ketsiakmen', 'parent'),
  ('yangoh', 'ngahane', 'parent'),
  ('ketsiakmen', 'ngami', 'parent'),
  ('ketsiakmen', 'manfeun_kamwa', 'parent'),
  ('ketsiakmen', 'ponkoua', 'parent'),
  ('ketsiakmen', 'manfeun_wandja', 'parent'),
  ('ketsiakmen', 'menmafeu', 'parent'),
  ('kamwa_chef', 'ngami', 'parent'),
  ('kamwa_chef', 'manfeun_kamwa', 'parent'),
  ('kamwa_chef', 'ponkoua', 'parent'),
  ('kamwa_chef', 'manfeun_wandja', 'parent'),
  ('kamwa_chef', 'menmafeu', 'parent'),
  ('ngami', 'tchouta', 'parent'),
  ('chef_bangwa', 'tchouta', 'parent'),
  ('tchouta', 'magni_tchaa', 'parent'),
  ('tchouta', 'latnta', 'parent'),
  ('manfeun_kamwa', 'mandja', 'parent'),
  ('manfeun_kamwa', 'tchatat', 'parent'),
  ('mandja', 'julienne', 'parent'),
  ('mandja', 'andrea', 'parent'),
  ('mandja', 'nyamba', 'parent'),
  ('mbetga', 'julienne', 'parent'),
  ('mbetga', 'andrea', 'parent'),
  ('mbetga', 'nyamba', 'parent'),
  ('tchatat', 'tchamba', 'parent'),
  ('tchatat', 'tchako', 'parent'),
  ('tchatat', 'ngassa', 'parent'),
  ('tchatat', 'petnga', 'parent'),
  ('tchatat', 'nkuikeu', 'parent'),
  ('manfeun_wandja', 'mbiakop', 'parent'),
  ('manfeun_wandja', 'nganko', 'parent'),
  ('manfeun_wandja', 'tchamba_wandja', 'parent'),
  ('manfeun_wandja', 'feumba', 'parent'),
  ('mbiakop', 'ngaha_magweum', 'parent'),
  ('mbiakop', 'ketcha', 'parent'),
  ('mbiakop', 'tchoua_joseph', 'parent'),
  ('mbiakop', 'tchantchou_b2', 'parent'),
  ('tchamba_wandja', 'ngantcha_francois', 'parent'),
  ('tchamba_wandja', 'njeunji', 'parent'),
  ('tchamba_wandja', 'fondja', 'parent'),
  ('tchamba_wandja', 'fumba', 'parent'),
  ('tchamba_wandja', 'mbaha', 'parent'),
  ('feumba', 'tchaya_f', 'parent'),
  ('menmafeu', 'ntchandji', 'parent'),
  ('menmafeu', 'nguedi', 'parent'),
  ('menmafeu', 'mbacoup_marie', 'parent'),
  ('menmafeu', 'ngo_nkwa', 'parent'),
  ('menmafeu', 'ngounkam', 'parent'),
  ('menmafeu', 'tandja', 'parent'),
  ('menmafeu', 'sangaha1', 'parent'),
  ('ngoupnganwki', 'ntchandji', 'parent'),
  ('ngoupnganwki', 'nguedi', 'parent'),
  ('ngoupnganwki', 'mbacoup_marie', 'parent'),
  ('ngoupnganwki', 'ngo_nkwa', 'parent'),
  ('ngoupnganwki', 'ngounkam', 'parent'),
  ('ngoupnganwki', 'tandja', 'parent'),
  ('ngoupnganwki', 'sangaha1', 'parent'),
  ('ntchandji', 'sadrak', 'parent'),
  ('ntchandji', 'yatgwe', 'parent'),
  ('keitcata', 'sadrak', 'parent'),
  ('keitcata', 'yatgwe', 'parent'),
  ('sadrak', 'djagou_c', 'parent'),
  ('sadrak', 'tchakounte', 'parent'),
  ('nkoua', 'djagou_c', 'parent'),
  ('nkoua', 'tchakounte', 'parent'),
  ('yatgwe', 'tchana_c', 'parent'),
  ('mbacoup_marie', 'catherine_mbiakop', 'parent'),
  ('mbacoup_marie', 'yikam', 'parent'),
  ('mbacoup_marie', 'nguehá', 'parent'),
  ('mbouka1', 'catherine_mbiakop', 'parent'),
  ('mbouka1', 'yikam', 'parent'),
  ('mbouka1', 'nguehá', 'parent'),
  ('catherine_mbiakop', 'tchoukeu', 'parent'),
  ('catherine_mbiakop', 'nghaa', 'parent'),
  ('catherine_mbiakop', 'wandja_p', 'parent'),
  ('catherine_mbiakop', 'tognia', 'parent'),
  ('catherine_mbiakop', 'ngafeu', 'parent'),
  ('catherine_mbiakop', 'ntchaaga', 'parent'),
  ('catherine_mbiakop', 'mbatchou1', 'parent'),
  ('tchaga_martin', 'tchoukeu', 'parent'),
  ('tchaga_martin', 'nghaa', 'parent'),
  ('tchaga_martin', 'wandja_p', 'parent'),
  ('tchaga_martin', 'tognia', 'parent'),
  ('tchaga_martin', 'ngafeu', 'parent'),
  ('tchaga_martin', 'ntchaaga', 'parent'),
  ('tchaga_martin', 'mbatchou1', 'parent'),
  ('ngo_nkwa', 'tchantchou_sb1', 'parent'),
  ('ngo_nkwa', 'wandja_sb1', 'parent'),
  ('ngo_nkwa', 'ngankwi', 'parent'),
  ('ngali_wandja', 'tchantchou_sb1', 'parent'),
  ('ngali_wandja', 'wandja_sb1', 'parent'),
  ('ngali_wandja', 'ngankwi', 'parent'),
  ('ngounkam', 'tathou', 'parent'),
  ('tandja', 'moise_tchoumwa1', 'parent'),
  ('mbouka2', 'moise_tchoumwa1', 'parent'),
  ('sangaha1', 'ntangnja', 'parent'),
  ('sangaha1', 'moise_tchoumwa2', 'parent'),
  ('sangaha1', 'elisabeth_mbacop', 'parent'),
  ('mbeuntcha', 'ntangnja', 'parent'),
  ('mbeuntcha', 'moise_tchoumwa2', 'parent'),
  ('mbeuntcha', 'elisabeth_mbacop', 'parent'),
  ('elisabeth_mbacop', 'tchapga_moise', 'parent'),
  ('elisabeth_mbacop', 'tchapda_suzanne', 'parent'),
  ('elisabeth_mbacop', 'baka_mbianda', 'parent'),
  ('elisabeth_mbacop', 'moise_mbanda', 'parent'),
  ('elisabeth_mbacop', 'mbatchou2', 'parent'),
  ('elisabeth_mbacop', 'esther_nya', 'parent'),
  ('elisabeth_mbacop', 'tchitngia', 'parent'),
  ('elisabeth_mbacop', 'mbu_martin', 'parent'),
  ('sangaha1', 'jean_kamwa', 'parent'),
  ('sangaha1', 'kamtchoum', 'parent'),
  ('sangaha1', 'tchatap', 'parent'),
  ('sangaha1', 'batochum', 'parent'),
  ('sangaha1', 'rebecca', 'parent'),
  ('ngaba', 'jean_kamwa', 'parent'),
  ('ngaba', 'kamtchoum', 'parent'),
  ('ngaba', 'tchatap', 'parent'),
  ('ngaba', 'batochum', 'parent'),
  ('ngaba', 'rebecca', 'parent'),
  ('menmafeu', 'wandja_joseph', 'parent'),
  ('menmafeu', 'lucas_sandjo', 'parent'),
  ('menmafeu', 'robert_ziki', 'parent'),
  ('shoumtcheut', 'wandja_joseph', 'parent'),
  ('shoumtcheut', 'lucas_sandjo', 'parent'),
  ('shoumtcheut', 'robert_ziki', 'parent'),
  ('wandja_joseph', 'mbacop_honorine', 'parent'),
  ('wandja_joseph', 'nyoya', 'parent'),
  ('wandja_joseph', 'noukeu', 'parent'),
  ('wandja_joseph', 'ngaha_jean', 'parent'),
  ('lucas_sandjo', 'ntchamba_zite', 'parent'),
  ('lucas_sandjo', 'tounouomkeu', 'parent'),
  ('lucas_sandjo', 'mbaagnia', 'parent'),
  ('lucas_sandjo', 'ntoukam', 'parent'),
  ('lucas_sandjo', 'assibeyi', 'parent'),
  ('lucas_sandjo', 'tchabewe', 'parent'),
  ('robert_ziki', 'nanseu', 'parent'),
  ('robert_ziki', 'boungang', 'parent'),
  ('robert_ziki', 'ngankui_marie', 'parent'),
  ('robert_ziki', 'wandja_paul', 'parent'),
  ('robert_ziki', 'samen', 'parent'),
  ('robert_ziki', 'mbacop_flaure', 'parent'),
  ('robert_ziki', 'tounoumkeu_vieny', 'parent'),
  ('menmafeu', 'ngonkam', 'parent'),
  ('bacop', 'ngonkam', 'parent'),
  ('ngonkam', 'touateu', 'parent'),
  ('ngonkam', 'ndan_koua', 'parent'),
  ('ngonkam', 'yomi', 'parent'),
  ('ngonkam', 'nyangnwa', 'parent'),
  ('ngonkam', 'nde_nounjeu', 'parent'),
  ('menmafeu', 'manfeun_wandja2', 'parent'),
  ('menmafeu', 'faleu', 'parent'),
  ('ngayo', 'manfeun_wandja2', 'parent'),
  ('ngayo', 'faleu', 'parent'),
  ('manfeun_wandja2', 'pauline', 'parent'),
  ('manfeun_wandja2', 'ndjassu', 'parent'),
  ('manfeun_wandja2', 'njeunga', 'parent'),
  ('faleu', 'wandja_sarah', 'parent'),
  ('faleu', 'tagni', 'parent'),
  ('faleu', 'ngantcha_mbatkam', 'parent'),
  ('faleu', 'yomi_marthe', 'parent'),
  ('faleu', 'bakop_francois', 'parent'),
  ('yamba', 'wandja_sarah', 'parent'),
  ('yamba', 'tagni', 'parent'),
  ('yamba', 'ngantcha_mbatkam', 'parent'),
  ('yamba', 'yomi_marthe', 'parent'),
  ('yamba', 'bakop_francois', 'parent'),
  ('faleu', 'minkeu_djacheun', 'parent'),
  ('faleu', 'djamfa', 'parent'),
  ('faleu', 'ndzigna', 'parent'),
  ('faleu', 'kouamen', 'parent'),
  ('ntangnou', 'minkeu_djacheun', 'parent'),
  ('ntangnou', 'djamfa', 'parent'),
  ('ntangnou', 'ndzigna', 'parent'),
  ('ntangnou', 'kouamen', 'parent'),
  ('faleu', 'maria_wandja', 'parent'),
  ('faleu', 'lydia', 'parent'),
  ('faleu', 'helene_nkuinze', 'parent'),
  ('faleu', 'frida', 'parent'),
  ('faleu', 'charlotte', 'parent'),
  ('nyato', 'maria_wandja', 'parent'),
  ('nyato', 'lydia', 'parent'),
  ('nyato', 'helene_nkuinze', 'parent'),
  ('nyato', 'frida', 'parent'),
  ('nyato', 'charlotte', 'parent'),
  ('faleu', 'alice', 'parent'),
  ('faleu', 'julienne_tchatat', 'parent'),
  ('faleu', 'ketsikmen_elie', 'parent'),
  ('faleu', 'moise_djacheun', 'parent'),
  ('faleu', 'christina', 'parent'),
  ('faleu', 'rose', 'parent'),
  ('noutcha', 'alice', 'parent'),
  ('noutcha', 'julienne_tchatat', 'parent'),
  ('noutcha', 'ketsikmen_elie', 'parent'),
  ('noutcha', 'moise_djacheun', 'parent'),
  ('noutcha', 'christina', 'parent'),
  ('noutcha', 'rose', 'parent')
) as l(a, b, type);

-- -----------------------------------------------------------------------------
-- Vérification
-- -----------------------------------------------------------------------------
select
  (select count(*) from persons)                             as personnes,
  (select count(*) from relationships where type = 'parent') as liens_filiation,
  (select count(*) from relationships where type = 'spouse') as liens_mariage;

-- Fiches sans aucun lien — elles apparaissent dans la section « Pas encore
-- reliées » de l'arbre. Doit ne renvoyer que ta propre fiche de super admin.
select p.first_name
from persons p
where not exists (
  select 1 from relationships r
  where r.person_id = p.id or r.related_person_id = p.id
)
order by p.first_name;

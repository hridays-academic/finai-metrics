"""Builds backend/data/skyline_typed.json (phase 25, DRAFT wording). Run from backend/: python scripts/skyline_typed_build.py

Tiers: 0 = 100 (strong, few think of it), 1 = 85 (strong, less rare), 2 = 50 (fine but common),
3 = 25 (weak for this business, or the first thing everyone says). Rarity is our estimate.
"""
import json
from pathlib import Path

# (tier, why, ways of saying it...)
PLACES = [
    (0, "They wash clothes all day, so they get through powder fast.", "dhobi", "dhobis", "dhobi ghat", "washerman", "washermen", "washer man", "laundry man", "laundrymen"),
    (0, "That's where families washed clothes, so the need is right there.", "river ghat", "ghat", "riverbank", "river bank", "river", "riverside", "bathing ghat"),
    (0, "The women washing there are the ones who choose the powder.", "village pond", "pond", "talab", "lake", "tank"),
    (0, "People gather there every day to fetch water and wash.", "village well", "well", "handpump", "hand pump", "public tap", "water tap", "tap"),
    (0, "Villagers come once a week to buy what they need in one go.", "haat", "weekly market", "weekly bazaar", "village haat", "shandy", "santhe", "sunday market", "weekly haat"),
    (0, "Workers paid each week want cheap things that do the job.", "mill workers", "mill", "textile mill", "mill gate", "factory gate", "factory workers", "workers"),
    (0, "Many families packed close together, all washing by hand.", "chawl", "chawls", "slum", "slums", "basti", "jhuggi"),
    (0, "Huge crowds from many villages, all in one day.", "mela", "village fair", "fair", "melas", "jatra", "fairground"),
    (0, "Laundries use powder by the sack, every single day.", "laundry", "laundries", "laundromat", "laundry shop", "dry cleaner", "dry cleaners", "ironing shop", "istriwala", "presswala"),
    (0, "Every family stops there daily, so they'd see your packets.", "milk booth", "dairy", "milk shop", "milk dairy", "doodhwala", "milkman"),
    (0, "Women's groups trust each other's tips and buy together.", "mahila mandal", "self help group", "womens group", "ladies club", "kitty party"),
    (1, "You meet the buyer face to face and can show the powder works.", "door to door", "house to house", "homes", "people homes", "houses", "doorstep", "door step", "every house", "home", "peoples homes"),
    (1, "Neighbours trust you already, and tell their friends.", "neighbours", "neighbors", "neighbourhood", "neighborhood", "nearby houses", "mohalla", "next door"),
    (1, "Small shops are where most families buy things every day.", "kirana", "kirana store", "kirana shop", "corner shop", "small shop", "small shops", "local shop", "local store", "provision store", "bania", "baniya", "neighbourhood shop", "paan shop"),
    (1, "Everyone visits once a month for rations.", "ration shop", "ration store", "fair price shop", "ration"),
    (1, "Co-ops sell cheap staples to members who count every rupee.", "cooperative store", "co op store", "cooperative", "co op", "consumer cooperative", "society store"),
    (1, "Big brands barely reached villages, where price mattered most.", "village", "villages", "rural areas", "countryside", "gaon", "rural india", "rural"),
    (1, "Small towns had few brands and plenty of hand-washing.", "small towns", "small town", "towns", "town", "kasba", "qasba"),
    (1, "Lots of homes in one place, so one visit reaches many buyers.", "housing society", "society", "apartment", "apartments", "building", "flats", "colony", "housing colony"),
    (1, "You go to the buyers instead of waiting for them.", "bicycle", "cycle", "from my bicycle", "on a bicycle", "on my cycle", "bike"),
    (1, "A cart takes the stall to wherever the crowd is.", "cart", "handcart", "hand cart", "thela", "pushcart", "push cart", "hawker", "hawking", "pheriwala", "feriwala"),
    (1, "They do most of the washing and choose what to buy.", "housewives", "housewife", "women", "mothers", "ladies", "homemakers"),
    (2, "Crowds come, but so do louder sellers.", "market", "local market", "markets", "bazaar", "bazar", "market place", "marketplace"),
    (2, "Shoppers come for food, not for something new to wash with.", "vegetable market", "sabzi mandi", "sabzi market", "mandi", "grain market", "fish market", "fruit market"),
    (2, "Fine, but a new brand gets the back shelf.", "grocery", "grocery store", "grocery shop", "general store", "general stores", "departmental store", "department store", "provision shop"),
    (2, "Passers-by might stop, if they're not in a hurry.", "street", "streets", "roadside", "road side", "footpath", "pavement", "street corner", "stall", "street stall", "road"),
    (2, "Busy, but travellers rarely buy powder on the way.", "railway station", "train station", "station", "railway", "train", "platform"),
    (2, "Crowded, but people are rushing to catch a bus.", "bus stand", "bus stop", "bus station", "bus depot"),
    (2, "One deal moves a lot, but they want a cut you can't spare yet.", "wholesaler", "wholesale", "distributor", "dealer", "stockist", "agent", "wholesale market"),
    (2, "Students wash their own clothes, but buy very little.", "hostel", "hostels", "pg", "paying guest", "dormitory", "boarding school"),
    (2, "Friends and family will buy once, to be kind.", "friends", "family", "relatives", "friends and family"),
    (2, "Workmates might try it, but they shop at home.", "colleagues", "coworkers", "workplace", "workmates"),
    (2, "Farmers' clothes get dirty, but cash is tight until harvest.", "farmers", "farm", "fields", "kisan"),
    (2, "Pots and pans shops see the same buyers, but it's a stretch.", "utensil shop", "bartan shop", "steel shop", "kitchen shop"),
    (2, "Tailors and cloth shops meet people who care about clothes.", "cloth shop", "tailor", "tailors", "saree shop", "textile shop", "clothes shop", "clothing store"),
    (2, "A soap shop already has buyers, and already has rivals.", "soap shop", "soap store", "soap seller"),
    (3, "The first idea everyone has, and too vague to plan with.", "shop", "shops", "store", "stores", "a shop"),
    (3, "There were almost none in 1969, and they want known brands.", "supermarket", "super market", "hypermarket", "big bazaar", "dmart", "d mart", "reliance fresh", "big store"),
    (3, "No malls in 1969, and the rent would eat every rupee.", "mall", "malls", "shopping mall", "shopping centre", "shopping center"),
    (3, "No internet for decades yet.", "online", "internet", "website", "amazon", "flipkart", "e commerce", "ecommerce", "app", "instagram"),
    (3, "Nobody looks for washing powder next to medicine.", "chemist", "medical store", "pharmacy", "medical shop", "chemist shop"),
    (3, "Children don't buy the family's washing powder.", "school", "schools", "college", "colleges", "university"),
    (3, "Office workers aren't shopping for powder at work.", "office", "offices", "bank", "company", "corporate"),
    (3, "They buy in bulk from suppliers they already know.", "hotel", "hotels", "restaurant", "restaurants", "dhaba", "canteen"),
    (3, "Hospitals buy from approved suppliers, not a new name.", "hospital", "hospitals", "clinic"),
    (3, "Government buyers want tenders and years of records.", "army", "army camp", "police", "government", "military"),
    (3, "Too far before anyone at home knows your name.", "abroad", "export", "dubai", "america", "another country", "foreign"),
    (3, "People come to pray, not to shop.", "temple", "outside a temple", "mosque", "church", "gurudwara", "dargah"),
    (3, "People came for a film, not for powder.", "cinema", "movie theatre", "theatre", "theater", "movie hall"),
    (3, "Crowds pass by, but nobody carries washing powder home from there.", "park", "garden", "beach", "playground"),
    (3, "Travellers don't buy washing powder.", "airport", "port", "highway", "petrol pump"),
    (3, "Guests come to celebrate, not to buy.", "wedding", "weddings", "party", "function"),
    (3, "Customers come for a haircut, not powder.", "barber", "barber shop", "salon", "beauty parlour"),
    (3, "Tea drinkers aren't thinking about laundry.", "tea stall", "chai stall", "chai shop", "tea shop"),
    (3, "Sweets and snacks, not soap.", "sweet shop", "mithai shop", "bakery", "halwai"),
    (3, "A hardware shop sells tools; powder looks out of place.", "hardware shop", "hardware store", "kirana hardware"),
    (3, "The post office doesn't sell goods.", "post office", "post"),
    (3, "Pilgrims carry little and buy offerings.", "pilgrims", "pilgrimage", "tirth"),
    (3, "Drivers are passing through, not doing laundry.", "truck drivers", "truck stop", "auto stand", "taxi stand"),
    (3, "Gyms didn't exist for most people then.", "gym", "gyms", "sports club"),
    (3, "Your own backyard is where you make it; nobody walks by.", "backyard", "garage", "courtyard"),
    (3, "Prisons buy through the government, slowly.", "jail", "prison"),
]

TRY_IT = [
    (0, "A catchy song with the name sticks in everyone's head.", "jingle", "a jingle", "catchy song", "song", "catchy jingle", "theme song", "ad song", "advertising song"),
    (0, "Nobody fears trying if they can get their money back.", "money back guarantee", "money back", "refund", "guarantee", "full refund", "money back offer"),
    (0, "Seeing a dirty shirt come clean beats any promise.", "demo", "demonstration", "live demo", "wash test", "washing demo", "show it working", "before and after", "side by side test", "comparison test"),
    (0, "If the dhobi uses it, the whole street notices.", "give dhobis free", "dhobi", "dhobis", "washermen", "laundry men"),
    (0, "Tiny cheap packets let anyone try it for a coin or two.", "sachets", "sachet", "small packets", "small packet", "mini packs", "trial pack", "one rupee pack", "small pack"),
    (0, "Painted walls stay up for years in every village.", "wall painting", "painted walls", "wall ads", "wall writing", "wall advert", "graffiti"),
    (0, "A van with a loudspeaker reaches villages no paper does.", "loudspeaker", "van with speaker", "loudspeaker van", "announcement van", "megaphone", "mic announcement", "rickshaw announcement"),
    (0, "Swap their old soap bar for a packet, and they'll try it.", "exchange offer", "swap old soap", "exchange", "trade in"),
    (0, "A street play draws a crowd and makes them laugh.", "street play", "nukkad natak", "skit", "drama", "puppet show"),
    (1, "Free packets get it into homes, but they cost you.", "free samples", "free sample", "samples", "sample", "free trial", "sample packets", "trial", "free packet", "freebies"),
    (1, "Radio reaches far, cheaply, even where there's no TV.", "radio", "radio ad", "radio advert", "radio advertisement", "radio jingle", "vividh bharati"),
    (1, "Film audiences sit still and watch the ads.", "cinema ad", "cinema advert", "ad in cinema", "movie ad", "theatre ad", "slide in cinema"),
    (1, "A friendly character people remember.", "mascot", "cartoon character", "brand character", "character"),
    (1, "A bright packet stands out on a crowded shelf.", "packaging", "nice packaging", "bright packet", "bright packaging", "colourful packet", "attractive packing", "packet design"),
    (1, "A much lower price makes trying it an easy choice.", "low price", "cheap price", "lower price", "cheaper", "cheap", "price cut", "undercut", "affordable"),
    (1, "People trust what their friends say.", "word of mouth", "tell friends", "recommendations", "recommendation", "spread the word"),
    (1, "Paying buyers to bring friends grows it on its own.", "referral", "refer a friend", "referral bonus", "refer"),
    (1, "Going door to door, you can show it and answer questions.", "door to door", "house to house", "door to door sales", "salesmen", "salesman", "sales team"),
    (1, "A stall at a mela meets thousands in a day.", "mela stall", "fair stall", "stall at a fair", "mela", "fair", "exhibition", "trade fair"),
    (1, "Shopkeepers push what earns them more.", "shopkeeper margin", "dealer margin", "commission", "pay shopkeepers more", "shop margin", "credit to shops"),
    (2, "Few homes had a TV yet, and it's costly.", "tv ad", "tv advert", "television", "tv", "tv commercial", "television ad", "commercial", "doordarshan"),
    (2, "Papers reach readers, but most can't picture a powder from print.", "newspaper", "newspaper ad", "newspapers", "paper ad", "magazine", "magazine ad"),
    (2, "Cheap and visible, though easy to walk past.", "poster", "posters", "banner", "banners", "flyers", "flyer", "pamphlets", "leaflets", "leaflet", "pamphlet", "handbills"),
    (2, "Seen by many, but they cost a lot for a small brand.", "billboard", "billboards", "hoarding", "hoardings", "big sign"),
    (2, "Fun, but people enter for the prize, not the powder.", "contest", "competition", "lucky draw", "raffle", "lottery", "quiz"),
    (2, "Money off works, but it trains people to wait for it.", "coupons", "coupon", "voucher", "vouchers", "cashback"),
    (2, "A gift gets attention, but the gift gets remembered, not you.", "free gift", "gift", "gifts", "free bucket", "free bowl", "free spoon"),
    (2, "Two for one gets a try, but it costs you a lot.", "buy one get one", "bogo", "buy 1 get 1 free", "buy one get one free", "two for one", "2 for 1"),
    (2, "A sale gets a try from bargain hunters.", "discount", "discounts", "sale", "offer", "offers", "deal"),
    (2, "Sponsoring a team puts your name in front of crowds, for a price.", "sponsorship", "sponsor", "sponsor cricket", "sponsor a team", "sponsor an event"),
    (2, "Stars sell, but they cost more than you earn in a year.", "celebrity", "celebrity endorsement", "film star", "cricketer", "bollywood actor", "actor", "actress", "famous person", "brand ambassador"),
    (2, "Happy buyers' words help, once you have some.", "reviews", "review", "testimonials", "testimonial", "ratings"),
    (2, "A good shop display helps, once the shop stocks you.", "display", "shop display", "window display", "shelf display", "stand"),
    (2, "A short, sharp line helps people remember you.", "slogan", "tagline", "catchy slogan", "motto"),
    (2, "A placement in a film costs a lot but gets seen.", "film placement", "product placement", "in a movie", "movie placement"),
    (2, "Schools reach families, but children don't buy powder.", "school programme", "school visit", "school event"),
    (3, "The first idea everyone has; it needs to say how.", "advertisement", "advert", "ads", "ad", "advertising", "advertisment", "advertise", "adverts"),
    (3, "Marketing is the whole job, not a plan.", "marketing", "promotion", "promote", "publicity", "branding", "brand"),
    (3, "No social media for decades yet.", "social media", "instagram", "facebook", "twitter", "influencer", "influencers", "youtube", "whatsapp", "tiktok", "reels", "snapchat"),
    (3, "No internet for decades yet.", "website", "online ads", "google ads", "internet", "email", "emails", "online", "pop up ads", "app", "sms", "text message"),
    (3, "A logo alone won't make anyone try it.", "logo", "new logo", "brand logo"),
    (3, "A new name doesn't tell anyone what it's for.", "new name", "rename", "change name", "name change"),
    (3, "A higher price makes a new name harder to try.", "premium", "high price", "expensive", "raise price", "luxury"),
    (3, "Fireworks and balloons are gone in a minute.", "fireworks", "balloons", "balloon", "skywriting", "airplane banner"),
    (3, "Phoning strangers in 1975 meant few phones and big bills.", "phone calls", "telemarketing", "call people", "cold calling"),
    (3, "Selling abroad first means nobody at home knows you.", "export", "sell abroad", "abroad"),
    (3, "Making it better matters, but nobody knows to try it yet.", "better quality", "improve quality", "quality", "better product", "make it better"),
    (3, "A new smell is nice, but it won't bring first-time buyers.", "perfume", "fragrance", "nice smell", "scent"),
    (3, "Bigger packs ask more of someone who's never tried it.", "bigger packs", "big pack", "family pack", "bulk pack"),
    (3, "Begging for a try puts people off.", "beg", "ask nicely", "please"),
    (3, "Free delivery helps once people want it.", "free delivery", "home delivery", "delivery"),
    (3, "Shouting louder than rivals rarely works.", "shout", "shouting", "yell"),
    (3, "A clever name helps a little, but not on its own.", "catchy name", "good name", "nice name"),
    (3, "Copying the big brand's look gets you into trouble.", "copy big brand", "copy", "fake", "look like surf"),
    (3, "Giving the whole thing away for free sinks you.", "free", "give it free", "free for everyone", "give away"),
    (3, "A flash mob was decades away, and it's costly.", "flash mob", "dance", "event"),
    (3, "Emails and texts didn't exist for buyers then.", "newsletter", "mailers", "mailing list"),
    (3, "Loyalty cards need regular buyers first.", "loyalty card", "loyalty program", "points card", "membership"),
    (3, "Stickers are cheap but forgotten fast.", "stickers", "sticker", "badges"),
    (3, "Writing letters to strangers rarely gets a reply.", "letters", "post letters"),
    (3, "Shops won't stock a name nobody asks for.", "put it in shops", "shops", "stores", "supermarket"),
]


def answers(rows):
    out = []
    for i, (tier, why, *says) in enumerate(rows, 1):
        out.append({"id": f"a{i:02d}", "tier": tier, "why": why, "say": list(says)})
    return out


def main():
    data = {
        "note": "Phase 25 typed turns (DRAFT wording; vault: Areas/Phase 25 prompt). Day 1 only, for the slice. Built by scripts/skyline_typed_build.py; edit there.",
        "days": [{
            "n": 1,
            "turns": [
                {
                    "kind": "typed", "year": 1969, "title": "The first packets", "stage": 0,
                    "story": "You mix a cheap washing powder in your backyard. Nobody has heard of your brand.",
                    "question": "Name a place to sell cheap washing powder.",
                    "hint": "One to three words is plenty. Try a place you have walked past.",
                    "answers": answers(PLACES),
                    "real": {
                        "answer": "door to door",
                        "text": "He cycled door to door around his town, selling packets at about ₹3.50 a kilo, a quarter of the big brand's price.",
                        "source": "https://www.thebetterindia.com/171504/gujarat-nirma-karsanbhai-patel-make-in-india/",
                        "also": ["https://www.business-standard.com/article/economy-policy/inventor-of-low-cost-detergents-110080400121_1.html"],
                    },
                },
                {
                    "kind": "typed", "year": 1975, "title": "Beyond home", "stage": 1,
                    "story": "Your powder sells well near home, but most people have never heard of it.",
                    "question": "Name something that gets people to try a brand nobody knows.",
                    "answers": answers(TRY_IT),
                    "real": {
                        "answer": "jingle",
                        "text": "A short, catchy jingle with the brand's name went out on the radio in 1975 and later on TV. It ran for decades.",
                        "source": "https://www.afaqs.com/news/advertising/50-years-on-nirma-reworks-its-iconic-jingle-for-a-changed-india-10910320",
                    },
                },
            ],
        }],
    }
    out = Path(__file__).resolve().parent.parent / "data" / "skyline_typed.json"
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for t in data["days"][0]["turns"]:
        tiers = [sum(1 for a in t["answers"] if a["tier"] == k) for k in range(4)]
        print(t["title"], len(t["answers"]), "answers, tiers", tiers)


if __name__ == "__main__":
    main()

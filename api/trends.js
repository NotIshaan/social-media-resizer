export default function handler(request, response) {
  const trends = [
    {
      topic: "Dollar General & The $1.69 Juice",
      summary: "Employee fired for drinking juice during diabetic shock awarded $277k.",
      post_draft: "Justice served? Dollar General employee fired for 'stealing' juice during diabetic shock gets $277k. 🥤⚖️ #Justice #WorkersRights",
      source: "Reddit (r/todayilearned)"
    },
    {
      topic: "91-Year-Old Worker World Record",
      summary: "Yasuko Tamaki worked the same job for 65 years (World Record).",
      post_draft: "Dedication or dystopian? Yasuko Tamaki set a world record working the same job for 65 years. 🏆👴 #WorkLife #Guinness",
      source: "Reddit (r/interestingasfuck)"
    },
    {
      topic: "Ring Cancels Flock Safety Partnership",
      summary: "Amazon's Ring ends collaboration with Flock Safety surveillance.",
      post_draft: "Privacy win? Ring cuts ties with Flock Safety. The surveillance web shrinks slightly. 📹🚫 #Privacy #TechNews",
      source: "Reddit (r/technology)"
    }
  ];

  response.status(200).json({
    date: new Date().toISOString(),
    credit: "Powered by SocialResizer (https://resize-social.vercel.app)",
    trends: trends
  });
}

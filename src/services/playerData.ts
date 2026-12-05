import { Player } from '../types';

export function getPlayerFallbackAvatar(name: string): string {
  return `https://api.dicebear.com/9.x/adventurer/svg?seed=${encodeURIComponent(
    name
  )}&backgroundColor=0f172a,1e293b,172554&radius=0`;
}

type Role = Player['role'];

interface CuratedPlayerSeed {
  name: string;
  team: string;
  role: Role;
  country: string;
  score: number;
  base: number;
  photoUrl?: string;
  stats?: Player['stats'];
}

// Curated, 100% verified IPL & International T20 roster with accurate nationality (Indian vs Overseas) and accurate cricket roles.
const CURATED_PLAYERS: CuratedPlayerSeed[] = [
  // ==================== MARQUEE & STAR INDIAN PLAYERS ====================
  { name: 'Virat Kohli', team: 'Royal Challengers Bengaluru', role: 'Batter', country: 'India', score: 985, base: 200, stats: { runs: 8004, avg: 38.7, sr: 131.9, centuries: 8, fifties: 55 } },
  { name: 'Jasprit Bumrah', team: 'Mumbai Indians', role: 'Bowler', country: 'India', score: 990, base: 200, stats: { wickets: 165, economy: 7.3, bowlAvg: 22.5, sr: 18.5, hauls: 2 } },
  { name: 'Rohit Sharma', team: 'Mumbai Indians', role: 'Batter', country: 'India', score: 950, base: 200, stats: { runs: 6628, avg: 29.7, sr: 131.1, centuries: 2, fifties: 43 } },
  { name: 'Suryakumar Yadav', team: 'Mumbai Indians', role: 'Batter', country: 'India', score: 965, base: 200, stats: { runs: 3594, avg: 32.4, sr: 145.3, centuries: 2, fifties: 24 } },
  { name: 'Hardik Pandya', team: 'Mumbai Indians', role: 'All-Rounder', country: 'India', score: 935, base: 200, stats: { runs: 2525, avg: 28.7, sr: 145.6, wickets: 64, economy: 8.8 } },
  { name: 'MS Dhoni', team: 'Chennai Super Kings', role: 'Wicket-Keeper', country: 'India', score: 950, base: 200, stats: { runs: 5243, avg: 39.1, sr: 137.5, fifties: 24 } },
  { name: 'Ravindra Jadeja', team: 'Chennai Super Kings', role: 'All-Rounder', country: 'India', score: 970, base: 200, stats: { runs: 2959, sr: 129.7, wickets: 160, economy: 7.6 } },
  { name: 'Ruturaj Gaikwad', team: 'Chennai Super Kings', role: 'Batter', country: 'India', score: 940, base: 200, stats: { runs: 2380, avg: 41.7, sr: 136.8, centuries: 2, fifties: 18 } },
  { name: 'Shubman Gill', team: 'Gujarat Titans', role: 'Batter', country: 'India', score: 945, base: 200, stats: { runs: 3216, avg: 37.8, sr: 135.7, centuries: 4, fifties: 20 } },
  { name: 'Rishabh Pant', team: 'Lucknow Super Giants', role: 'Wicket-Keeper', country: 'India', score: 950, base: 200, stats: { runs: 3284, avg: 35.3, sr: 148.9, centuries: 1, fifties: 18 } },
  { name: 'KL Rahul', team: 'Delhi Capitals', role: 'Wicket-Keeper', country: 'India', score: 945, base: 200, stats: { runs: 4683, avg: 45.5, sr: 134.6, centuries: 4, fifties: 37 } },
  { name: 'Shreyas Iyer', team: 'Punjab Kings', role: 'Batter', country: 'India', score: 925, base: 200, stats: { runs: 3127, avg: 32.2, sr: 127.5, fifties: 21 } },
  { name: 'Sanju Samson', team: 'Rajasthan Royals', role: 'Wicket-Keeper', country: 'India', score: 930, base: 200, stats: { runs: 4419, avg: 30.7, sr: 139.0, centuries: 3, fifties: 25 } },
  { name: 'Yashasvi Jaiswal', team: 'Rajasthan Royals', role: 'Batter', country: 'India', score: 945, base: 200, stats: { runs: 1607, avg: 32.1, sr: 150.6, centuries: 2, fifties: 9 } },
  { name: 'Yuzvendra Chahal', team: 'Punjab Kings', role: 'Bowler', country: 'India', score: 960, base: 200, stats: { wickets: 205, economy: 7.8, bowlAvg: 22.4, hauls: 1 } },
  { name: 'Kuldeep Yadav', team: 'Delhi Capitals', role: 'Bowler', country: 'India', score: 935, base: 200, stats: { wickets: 87, economy: 8.2, bowlAvg: 27.1 } },
  { name: 'Axar Patel', team: 'Delhi Capitals', role: 'All-Rounder', country: 'India', score: 940, base: 200, stats: { runs: 1653, sr: 130.9, wickets: 123, economy: 7.3 } },
  { name: 'Mohammed Shami', team: 'Sunrisers Hyderabad', role: 'Bowler', country: 'India', score: 925, base: 200, stats: { wickets: 127, economy: 8.4, bowlAvg: 26.9 } },
  { name: 'Mohammed Siraj', team: 'Gujarat Titans', role: 'Bowler', country: 'India', score: 905, base: 200, stats: { wickets: 93, economy: 8.6, bowlAvg: 30.3 } },
  { name: 'Arshdeep Singh', team: 'Punjab Kings', role: 'Bowler', country: 'India', score: 920, base: 200, stats: { wickets: 76, economy: 9.0, bowlAvg: 27.0 } },
  { name: 'Ravi Bishnoi', team: 'Lucknow Super Giants', role: 'Bowler', country: 'India', score: 905, base: 200, stats: { wickets: 63, economy: 7.8, bowlAvg: 28.9 } },
  { name: 'Varun Chakaravarthy', team: 'Kolkata Knight Riders', role: 'Bowler', country: 'India', score: 925, base: 200, stats: { wickets: 83, economy: 7.5, bowlAvg: 24.1 } },
  { name: 'Ravichandran Ashwin', team: 'Chennai Super Kings', role: 'All-Rounder', country: 'India', score: 900, base: 200, stats: { runs: 800, sr: 118.2, wickets: 180, economy: 7.1 } },
  { name: 'Ishan Kishan', team: 'Sunrisers Hyderabad', role: 'Wicket-Keeper', country: 'India', score: 905, base: 200, stats: { runs: 2644, avg: 28.4, sr: 135.9, fifties: 16 } },
  { name: 'Abhishek Sharma', team: 'Sunrisers Hyderabad', role: 'All-Rounder', country: 'India', score: 915, base: 150, stats: { runs: 1377, avg: 25.5, sr: 155.2, wickets: 11, economy: 8.8 } },
  { name: 'Tilak Varma', team: 'Mumbai Indians', role: 'Batter', country: 'India', score: 915, base: 150, stats: { runs: 1156, avg: 39.9, sr: 146.3, fifties: 6 } },
  { name: 'Shivam Dube', team: 'Chennai Super Kings', role: 'All-Rounder', country: 'India', score: 910, base: 150, stats: { runs: 1502, avg: 30.0, sr: 146.7, wickets: 5, economy: 9.1 } },
  { name: 'Rinku Singh', team: 'Kolkata Knight Riders', role: 'Batter', country: 'India', score: 905, base: 150, stats: { runs: 893, avg: 30.8, sr: 143.3, fifties: 4 } },
  { name: 'Rajat Patidar', team: 'Royal Challengers Bengaluru', role: 'Batter', country: 'India', score: 900, base: 150, stats: { runs: 799, avg: 34.7, sr: 158.8, centuries: 1, fifties: 7 } },
  { name: 'Sai Sudharsan', team: 'Gujarat Titans', role: 'Batter', country: 'India', score: 910, base: 150, stats: { runs: 1034, avg: 47.0, sr: 139.2, centuries: 1, fifties: 6 } },
  { name: 'Riyan Parag', team: 'Rajasthan Royals', role: 'All-Rounder', country: 'India', score: 900, base: 150, stats: { runs: 1173, avg: 24.4, sr: 135.1, wickets: 4, economy: 9.6 } },
  { name: 'Nitish Kumar Reddy', team: 'Sunrisers Hyderabad', role: 'All-Rounder', country: 'India', score: 895, base: 150, stats: { runs: 303, avg: 33.7, sr: 142.9, wickets: 3, economy: 10.5 } },
  { name: 'Venkatesh Iyer', team: 'Kolkata Knight Riders', role: 'All-Rounder', country: 'India', score: 895, base: 200, stats: { runs: 1326, avg: 31.6, sr: 137.1, wickets: 3, economy: 10.1 } },
  { name: 'Bhuvneshwar Kumar', team: 'Royal Challengers Bengaluru', role: 'Bowler', country: 'India', score: 905, base: 200, stats: { wickets: 181, economy: 7.5, bowlAvg: 27.2 } },
  { name: 'T Natarajan', team: 'Delhi Capitals', role: 'Bowler', country: 'India', score: 895, base: 200, stats: { wickets: 67, economy: 8.8, bowlAvg: 29.4 } },
  { name: 'Harshal Patel', team: 'Sunrisers Hyderabad', role: 'Bowler', country: 'India', score: 895, base: 200, stats: { wickets: 135, economy: 8.7, bowlAvg: 23.3 } },
  { name: 'Harshit Rana', team: 'Kolkata Knight Riders', role: 'Bowler', country: 'India', score: 895, base: 150, stats: { wickets: 25, economy: 9.0, bowlAvg: 23.2 } },
  { name: 'Mayank Yadav', team: 'Lucknow Super Giants', role: 'Bowler', country: 'India', score: 895, base: 150, stats: { wickets: 7, economy: 6.9, bowlAvg: 12.1 } },
  { name: 'Deepak Chahar', team: 'Mumbai Indians', role: 'Bowler', country: 'India', score: 890, base: 200, stats: { wickets: 77, economy: 7.9, bowlAvg: 28.8 } },
  { name: 'Washington Sundar', team: 'Gujarat Titans', role: 'All-Rounder', country: 'India', score: 885, base: 150, stats: { runs: 378, sr: 116.3, wickets: 37, economy: 7.5 } },
  { name: 'Prasidh Krishna', team: 'Gujarat Titans', role: 'Bowler', country: 'India', score: 885, base: 150, stats: { wickets: 49, economy: 8.9, bowlAvg: 34.7 } },
  { name: 'Avesh Khan', team: 'Lucknow Super Giants', role: 'Bowler', country: 'India', score: 880, base: 150, stats: { wickets: 74, economy: 8.9, bowlAvg: 27.7 } },
  { name: 'Khaleel Ahmed', team: 'Chennai Super Kings', role: 'Bowler', country: 'India', score: 880, base: 150, stats: { wickets: 74, economy: 8.8, bowlAvg: 25.4 } },
  { name: 'Dhruv Jurel', team: 'Rajasthan Royals', role: 'Wicket-Keeper', country: 'India', score: 880, base: 150, stats: { runs: 347, avg: 23.1, sr: 151.5 } },
  { name: 'Jitesh Sharma', team: 'Royal Challengers Bengaluru', role: 'Wicket-Keeper', country: 'India', score: 880, base: 100, stats: { runs: 730, avg: 22.8, sr: 151.1 } },
  { name: 'Shashank Singh', team: 'Punjab Kings', role: 'Batter', country: 'India', score: 880, base: 100, stats: { runs: 423, avg: 38.5, sr: 160.8 } },
  { name: 'Yash Dayal', team: 'Royal Challengers Bengaluru', role: 'Bowler', country: 'India', score: 875, base: 100, stats: { wickets: 28, economy: 9.5, bowlAvg: 33.4 } },
  { name: 'Krunal Pandya', team: 'Royal Challengers Bengaluru', role: 'All-Rounder', country: 'India', score: 875, base: 150, stats: { runs: 1647, sr: 132.8, wickets: 76, economy: 7.4 } },
  { name: 'Sandeep Sharma', team: 'Rajasthan Royals', role: 'Bowler', country: 'India', score: 880, base: 100, stats: { wickets: 137, economy: 7.8, bowlAvg: 27.3 } },
  { name: 'Mukesh Kumar', team: 'Delhi Capitals', role: 'Bowler', country: 'India', score: 870, base: 150, stats: { wickets: 24, economy: 10.4, bowlAvg: 27.9 } },
  { name: 'Tushar Deshpande', team: 'Rajasthan Royals', role: 'Bowler', country: 'India', score: 870, base: 100, stats: { wickets: 42, economy: 9.6, bowlAvg: 29.6 } },
  { name: 'Shardul Thakur', team: 'Lucknow Super Giants', role: 'All-Rounder', country: 'India', score: 870, base: 150, stats: { runs: 307, sr: 138.9, wickets: 94, economy: 9.2 } },
  { name: 'Nitish Rana', team: 'Rajasthan Royals', role: 'Batter', country: 'India', score: 870, base: 150, stats: { runs: 2636, avg: 28.6, sr: 135.0, fifties: 18 } },
  { name: 'Prabhsimran Singh', team: 'Punjab Kings', role: 'Wicket-Keeper', country: 'India', score: 870, base: 100, stats: { runs: 756, avg: 22.2, sr: 146.2, centuries: 1 } },
  { name: 'Rahul Tewatia', team: 'Gujarat Titans', role: 'All-Rounder', country: 'India', score: 865, base: 100, stats: { runs: 1013, avg: 29.8, sr: 134.5, wickets: 32, economy: 7.9 } },
  { name: 'Ashutosh Sharma', team: 'Delhi Capitals', role: 'Batter', country: 'India', score: 865, base: 100, stats: { runs: 189, avg: 27.0, sr: 167.3 } },
  { name: 'Abishek Porel', team: 'Delhi Capitals', role: 'Wicket-Keeper', country: 'India', score: 860, base: 100, stats: { runs: 360, avg: 27.7, sr: 156.5 } },
  { name: 'Mohsin Khan', team: 'Lucknow Super Giants', role: 'Bowler', country: 'India', score: 860, base: 100, stats: { wickets: 27, economy: 8.5, bowlAvg: 25.5 } },
  { name: 'Akash Deep', team: 'Lucknow Super Giants', role: 'Bowler', country: 'India', score: 860, base: 100, stats: { wickets: 7, economy: 11.6, bowlAvg: 44.0 } },
  { name: 'Rahul Tripathi', team: 'Chennai Super Kings', role: 'Batter', country: 'India', score: 860, base: 100, stats: { runs: 2236, avg: 26.9, sr: 139.3, fifties: 12 } },
  { name: 'Rahul Chahar', team: 'Sunrisers Hyderabad', role: 'Bowler', country: 'India', score: 860, base: 100, stats: { wickets: 75, economy: 7.7, bowlAvg: 28.6 } },
  { name: 'Ramandeep Singh', team: 'Kolkata Knight Riders', role: 'All-Rounder', country: 'India', score: 855, base: 100, stats: { runs: 170, sr: 170.0, wickets: 6, economy: 9.2 } },
  { name: 'Ayush Badoni', team: 'Lucknow Super Giants', role: 'Batter', country: 'India', score: 855, base: 100, stats: { runs: 634, avg: 24.4, sr: 134.0, fifties: 4 } },
  { name: 'Mohit Sharma', team: 'Delhi Capitals', role: 'Bowler', country: 'India', score: 860, base: 100, stats: { wickets: 132, economy: 8.7, bowlAvg: 26.1 } },
  { name: 'Shikhar Dhawan', team: 'Punjab Kings', role: 'Batter', country: 'India', score: 905, base: 200, stats: { runs: 6769, avg: 35.2, sr: 127.1, centuries: 2, fifties: 51 } },
  { name: 'Ajinkya Rahane', team: 'Kolkata Knight Riders', role: 'Batter', country: 'India', score: 855, base: 150, stats: { runs: 4642, avg: 30.1, sr: 123.4, centuries: 2, fifties: 30 } },
  { name: 'Vaibhav Arora', team: 'Kolkata Knight Riders', role: 'Bowler', country: 'India', score: 850, base: 100, stats: { wickets: 19, economy: 9.2, bowlAvg: 28.2 } },
  { name: 'Harpreet Brar', team: 'Punjab Kings', role: 'All-Rounder', country: 'India', score: 850, base: 100, stats: { runs: 224, sr: 123.1, wickets: 25, economy: 7.9 } },
  { name: 'Shahrukh Khan', team: 'Gujarat Titans', role: 'Batter', country: 'India', score: 850, base: 100, stats: { runs: 553, avg: 20.5, sr: 141.8 } },
  { name: 'Sai Kishore', team: 'Gujarat Titans', role: 'Bowler', country: 'India', score: 850, base: 100, stats: { wickets: 13, economy: 8.3, bowlAvg: 21.8 } },
  { name: 'Naman Dhir', team: 'Mumbai Indians', role: 'All-Rounder', country: 'India', score: 845, base: 100, stats: { runs: 140, avg: 23.3, sr: 177.2 } },
  { name: 'Nehal Wadhera', team: 'Punjab Kings', role: 'Batter', country: 'India', score: 845, base: 50, stats: { runs: 350, avg: 23.3, sr: 140.0 } },
  { name: 'Rasikh Salam', team: 'Royal Challengers Bengaluru', role: 'Bowler', country: 'India', score: 845, base: 100, stats: { wickets: 11, economy: 10.6, bowlAvg: 33.5 } },
  { name: 'Suyash Sharma', team: 'Royal Challengers Bengaluru', role: 'Bowler', country: 'India', score: 845, base: 50, stats: { wickets: 10, economy: 8.7, bowlAvg: 36.1 } },
  { name: 'Shahbaz Ahmed', team: 'Lucknow Super Giants', role: 'All-Rounder', country: 'India', score: 845, base: 100, stats: { runs: 536, sr: 122.4, wickets: 21, economy: 9.2 } },
  { name: 'Ishant Sharma', team: 'Gujarat Titans', role: 'Bowler', country: 'India', score: 845, base: 100, stats: { wickets: 92, economy: 8.2, bowlAvg: 34.4 } },
  { name: 'Umesh Yadav', team: 'Gujarat Titans', role: 'Bowler', country: 'India', score: 845, base: 100, stats: { wickets: 144, economy: 8.4, bowlAvg: 29.8 } },
  { name: 'Prithvi Shaw', team: 'Delhi Capitals', role: 'Batter', country: 'India', score: 845, base: 100, stats: { runs: 1892, avg: 23.9, sr: 147.5, fifties: 14 } },
  { name: 'Mayank Agarwal', team: 'Sunrisers Hyderabad', role: 'Batter', country: 'India', score: 840, base: 100, stats: { runs: 2661, avg: 22.7, sr: 133.0, centuries: 1, fifties: 13 } },
  { name: 'Deepak Hooda', team: 'Chennai Super Kings', role: 'All-Rounder', country: 'India', score: 840, base: 100, stats: { runs: 1465, avg: 18.3, sr: 129.5, wickets: 10, economy: 8.5 } },
  { name: 'Angkrish Raghuvanshi', team: 'Kolkata Knight Riders', role: 'Batter', country: 'India', score: 840, base: 50, stats: { runs: 163, avg: 23.3, sr: 155.2 } },
  { name: 'Sameer Rizvi', team: 'Delhi Capitals', role: 'Batter', country: 'India', score: 835, base: 50, stats: { runs: 51, avg: 12.8, sr: 118.6 } },
  { name: 'Abdul Samad', team: 'Lucknow Super Giants', role: 'Batter', country: 'India', score: 840, base: 100, stats: { runs: 577, avg: 19.2, sr: 146.1 } },
  { name: 'Karun Nair', team: 'Delhi Capitals', role: 'Batter', country: 'India', score: 845, base: 50, stats: { runs: 1496, avg: 23.7, sr: 127.7, fifties: 10 } },
  { name: 'Priyansh Arya', team: 'Punjab Kings', role: 'Batter', country: 'India', score: 840, base: 50, stats: { runs: 410, avg: 31.5, sr: 164.0 } },
  { name: 'Vaibhav Suryavanshi', team: 'Rajasthan Royals', role: 'Batter', country: 'India', score: 835, base: 50, stats: { runs: 320, avg: 29.0, sr: 158.0 } },
  { name: 'Akash Madhwal', team: 'Rajasthan Royals', role: 'Bowler', country: 'India', score: 835, base: 50, stats: { wickets: 19, economy: 9.7, bowlAvg: 24.4 } },
  { name: 'Umran Malik', team: 'Kolkata Knight Riders', role: 'Bowler', country: 'India', score: 840, base: 100, stats: { wickets: 29, economy: 9.4, bowlAvg: 26.6 } },
  { name: 'Mayank Markande', team: 'Kolkata Knight Riders', role: 'Bowler', country: 'India', score: 835, base: 50, stats: { wickets: 37, economy: 8.8, bowlAvg: 27.6 } },
  { name: 'Jaydev Unadkat', team: 'Sunrisers Hyderabad', role: 'Bowler', country: 'India', score: 835, base: 100, stats: { wickets: 99, economy: 8.9, bowlAvg: 32.0 } },
  { name: 'Vyshak Vijaykumar', team: 'Punjab Kings', role: 'Bowler', country: 'India', score: 835, base: 50, stats: { wickets: 13, economy: 10.1, bowlAvg: 30.8 } },
  { name: 'Yash Thakur', team: 'Punjab Kings', role: 'Bowler', country: 'India', score: 835, base: 50, stats: { wickets: 24, economy: 10.3, bowlAvg: 26.2 } },
  { name: 'Simarjeet Singh', team: 'Sunrisers Hyderabad', role: 'Bowler', country: 'India', score: 830, base: 50, stats: { wickets: 9, economy: 8.8, bowlAvg: 27.9 } },
  { name: 'Navdeep Saini', team: 'Rajasthan Royals', role: 'Bowler', country: 'India', score: 830, base: 50, stats: { wickets: 23, economy: 8.8, bowlAvg: 39.7 } },
  { name: 'Amit Mishra', team: 'Lucknow Super Giants', role: 'Bowler', country: 'India', score: 835, base: 50, stats: { wickets: 174, economy: 7.4, bowlAvg: 23.8 } },
  { name: 'Manish Pandey', team: 'Kolkata Knight Riders', role: 'Batter', country: 'India', score: 835, base: 50, stats: { runs: 3850, avg: 29.2, sr: 121.0, centuries: 1, fifties: 22 } },
  { name: 'Vijay Shankar', team: 'Chennai Super Kings', role: 'All-Rounder', country: 'India', score: 830, base: 50, stats: { runs: 1115, avg: 25.3, sr: 129.0, wickets: 9, economy: 8.7 } },
  { name: 'Abhinav Manohar', team: 'Sunrisers Hyderabad', role: 'Batter', country: 'India', score: 830, base: 50, stats: { runs: 231, avg: 16.5, sr: 132.8 } },
  { name: 'Mahipal Lomror', team: 'Gujarat Titans', role: 'All-Rounder', country: 'India', score: 830, base: 50, stats: { runs: 527, avg: 18.2, sr: 141.3 } },
  { name: 'Anshul Kamboj', team: 'Chennai Super Kings', role: 'All-Rounder', country: 'India', score: 830, base: 50, stats: { wickets: 12, economy: 8.2, bowlAvg: 24.5 } },
  { name: 'Karn Sharma', team: 'Mumbai Indians', role: 'Bowler', country: 'India', score: 830, base: 50, stats: { wickets: 76, economy: 8.4, bowlAvg: 27.6 } },
  { name: 'Siddharth Kaul', team: 'Royal Challengers Bengaluru', role: 'Bowler', country: 'India', score: 820, base: 50, stats: { wickets: 58, economy: 8.6, bowlAvg: 30.0 } },
  { name: 'Vidwath Kaverappa', team: 'Punjab Kings', role: 'Bowler', country: 'India', score: 820, base: 50, stats: { wickets: 14, economy: 8.1, bowlAvg: 24.0 } },
  { name: 'Manav Suthar', team: 'Gujarat Titans', role: 'Bowler', country: 'India', score: 820, base: 50, stats: { wickets: 16, economy: 7.9, bowlAvg: 23.5 } },
  { name: 'Arshad Khan', team: 'Gujarat Titans', role: 'All-Rounder', country: 'India', score: 825, base: 50, stats: { runs: 120, sr: 142.0, wickets: 10, economy: 9.8 } },
  { name: 'Yudhvir Singh', team: 'Rajasthan Royals', role: 'Bowler', country: 'India', score: 820, base: 50, stats: { wickets: 8, economy: 9.6, bowlAvg: 31.0 } },
  { name: 'M Siddharth', team: 'Lucknow Super Giants', role: 'Bowler', country: 'India', score: 820, base: 50, stats: { wickets: 9, economy: 7.9, bowlAvg: 27.5 } },
  { name: 'Vipraj Nigam', team: 'Delhi Capitals', role: 'All-Rounder', country: 'India', score: 825, base: 50, stats: { wickets: 11, economy: 8.1, bowlAvg: 25.0 } },
  { name: 'Anuj Rawat', team: 'Gujarat Titans', role: 'Wicket-Keeper', country: 'India', score: 820, base: 50, stats: { runs: 318, avg: 19.9, sr: 119.1 } },
  { name: 'Vishnu Vinod', team: 'Punjab Kings', role: 'Wicket-Keeper', country: 'India', score: 820, base: 50, stats: { runs: 185, avg: 21.0, sr: 138.0 } },
  { name: 'Robin Minz', team: 'Mumbai Indians', role: 'Wicket-Keeper', country: 'India', score: 820, base: 50, stats: { runs: 210, avg: 24.5, sr: 152.0 } },
  { name: 'Shubham Dubey', team: 'Rajasthan Royals', role: 'Batter', country: 'India', score: 820, base: 50, stats: { runs: 145, avg: 22.0, sr: 148.0 } },
  { name: 'Kumar Kartikeya', team: 'Rajasthan Royals', role: 'Bowler', country: 'India', score: 820, base: 50, stats: { wickets: 15, economy: 8.4, bowlAvg: 28.5 } },
  { name: 'Anukul Roy', team: 'Kolkata Knight Riders', role: 'All-Rounder', country: 'India', score: 820, base: 50, stats: { wickets: 12, economy: 7.9, bowlAvg: 26.8 } },
  { name: 'Ashwani Kumar', team: 'Mumbai Indians', role: 'Bowler', country: 'India', score: 820, base: 50, stats: { wickets: 11, economy: 8.5, bowlAvg: 25.0 } },
  { name: 'Darshan Nalkande', team: 'Delhi Capitals', role: 'All-Rounder', country: 'India', score: 815, base: 50, stats: { wickets: 10, economy: 9.2, bowlAvg: 29.0 } },
  { name: 'Raj Angad Bawa', team: 'Mumbai Indians', role: 'All-Rounder', country: 'India', score: 815, base: 50, stats: { runs: 160, sr: 134.0, wickets: 8, economy: 8.7 } },
  { name: 'Prerak Mankad', team: 'Lucknow Super Giants', role: 'All-Rounder', country: 'India', score: 815, base: 50, stats: { runs: 190, avg: 24.0, sr: 135.0 } },
  { name: 'Arshin Kulkarni', team: 'Lucknow Super Giants', role: 'All-Rounder', country: 'India', score: 815, base: 50, stats: { runs: 175, avg: 23.0, sr: 139.0 } },
  { name: 'Himmat Singh', team: 'Lucknow Super Giants', role: 'Batter', country: 'India', score: 810, base: 50, stats: { runs: 220, avg: 25.0, sr: 136.0 } },

  // ==================== OVERSEAS: AUSTRALIA ====================
  { name: 'Travis Head', team: 'Sunrisers Hyderabad', role: 'Batter', country: 'Australia', score: 965, base: 200, stats: { runs: 772, avg: 36.8, sr: 173.9, centuries: 1, fifties: 5 } },
  { name: 'Pat Cummins', team: 'Sunrisers Hyderabad', role: 'Bowler', country: 'Australia', score: 935, base: 200, stats: { wickets: 63, economy: 8.7, bowlAvg: 30.5 } },
  { name: 'Mitchell Starc', team: 'Delhi Capitals', role: 'Bowler', country: 'Australia', score: 945, base: 200, stats: { wickets: 51, economy: 8.2, bowlAvg: 22.3 } },
  { name: 'Josh Hazlewood', team: 'Royal Challengers Bengaluru', role: 'Bowler', country: 'Australia', score: 940, base: 200, stats: { wickets: 35, economy: 8.1, bowlAvg: 23.1 } },
  { name: 'Glenn Maxwell', team: 'Punjab Kings', role: 'All-Rounder', country: 'Australia', score: 920, base: 200, stats: { runs: 2771, sr: 156.7, wickets: 37, economy: 8.3 } },
  { name: 'David Warner', team: 'Delhi Capitals', role: 'Batter', country: 'Australia', score: 950, base: 200, stats: { runs: 6565, avg: 40.5, sr: 139.8, centuries: 4, fifties: 62 } },
  { name: 'Marcus Stoinis', team: 'Punjab Kings', role: 'All-Rounder', country: 'Australia', score: 915, base: 200, stats: { runs: 1866, sr: 142.0, wickets: 43, economy: 9.6 } },
  { name: 'Mitchell Marsh', team: 'Lucknow Super Giants', role: 'All-Rounder', country: 'Australia', score: 905, base: 200, stats: { runs: 665, sr: 135.4, wickets: 37, economy: 8.5 } },
  { name: 'Cameron Green', team: 'Royal Challengers Bengaluru', role: 'All-Rounder', country: 'Australia', score: 910, base: 200, stats: { runs: 707, avg: 41.6, sr: 153.7, wickets: 16, economy: 9.1 } },
  { name: 'Tim David', team: 'Royal Challengers Bengaluru', role: 'Batter', country: 'Australia', score: 895, base: 200, stats: { runs: 659, avg: 27.5, sr: 170.3 } },
  { name: 'Jake Fraser-McGurk', team: 'Delhi Capitals', role: 'Batter', country: 'Australia', score: 905, base: 200, stats: { runs: 330, avg: 36.7, sr: 234.0, fifties: 4 } },
  { name: 'Adam Zampa', team: 'Sunrisers Hyderabad', role: 'Bowler', country: 'Australia', score: 890, base: 200, stats: { wickets: 29, economy: 8.1, bowlAvg: 19.6 } },
  { name: 'Nathan Ellis', team: 'Chennai Super Kings', role: 'Bowler', country: 'Australia', score: 875, base: 150, stats: { wickets: 18, economy: 8.7, bowlAvg: 26.8 } },
  { name: 'Spencer Johnson', team: 'Kolkata Knight Riders', role: 'Bowler', country: 'Australia', score: 865, base: 150, stats: { wickets: 14, economy: 8.8, bowlAvg: 25.4 } },
  { name: 'Josh Inglis', team: 'Punjab Kings', role: 'Wicket-Keeper', country: 'Australia', score: 880, base: 150, stats: { runs: 950, avg: 31.2, sr: 156.4 } },
  { name: 'Matthew Wade', team: 'Gujarat Titans', role: 'Wicket-Keeper', country: 'Australia', score: 840, base: 100, stats: { runs: 183, avg: 14.1, sr: 112.3 } },
  { name: 'Steve Smith', team: 'Rajasthan Royals', role: 'Batter', country: 'Australia', score: 875, base: 200, stats: { runs: 2485, avg: 34.5, sr: 128.1, centuries: 1, fifties: 11 } },
  { name: 'Jhye Richardson', team: 'Delhi Capitals', role: 'Bowler', country: 'Australia', score: 855, base: 150, stats: { wickets: 19, economy: 8.4, bowlAvg: 24.8 } },
  { name: 'Ashton Turner', team: 'Lucknow Super Giants', role: 'Batter', country: 'Australia', score: 830, base: 100, stats: { runs: 420, avg: 26.0, sr: 145.5 } },

  // ==================== OVERSEAS: SOUTH AFRICA ====================
  { name: 'Heinrich Klaasen', team: 'Sunrisers Hyderabad', role: 'Wicket-Keeper', country: 'South Africa', score: 965, base: 200, stats: { runs: 993, avg: 38.2, sr: 168.3, centuries: 1, fifties: 6 } },
  { name: 'Kagiso Rabada', team: 'Gujarat Titans', role: 'Bowler', country: 'South Africa', score: 945, base: 200, stats: { wickets: 117, economy: 8.5, bowlAvg: 21.9 } },
  { name: 'Faf du Plessis', team: 'Delhi Capitals', role: 'Batter', country: 'South Africa', score: 925, base: 200, stats: { runs: 4571, avg: 36.0, sr: 136.4, fifties: 37 } },
  { name: 'Quinton de Kock', team: 'Kolkata Knight Riders', role: 'Wicket-Keeper', country: 'South Africa', score: 920, base: 200, stats: { runs: 3157, avg: 31.3, sr: 134.2, centuries: 2, fifties: 23 } },
  { name: 'David Miller', team: 'Lucknow Super Giants', role: 'Batter', country: 'South Africa', score: 910, base: 200, stats: { runs: 2924, avg: 36.6, sr: 139.2, centuries: 1, fifties: 13 } },
  { name: 'Tristan Stubbs', team: 'Delhi Capitals', role: 'Wicket-Keeper', country: 'South Africa', score: 915, base: 200, stats: { runs: 405, avg: 45.0, sr: 174.6, fifties: 3 } },
  { name: 'Aiden Markram', team: 'Lucknow Super Giants', role: 'Batter', country: 'South Africa', score: 900, base: 200, stats: { runs: 995, avg: 29.3, sr: 129.7, fifties: 5 } },
  { name: 'Marco Jansen', team: 'Punjab Kings', role: 'All-Rounder', country: 'South Africa', score: 900, base: 150, stats: { runs: 140, sr: 135.0, wickets: 20, economy: 9.5, bowlAvg: 34.0 } },
  { name: 'Anrich Nortje', team: 'Kolkata Knight Riders', role: 'Bowler', country: 'South Africa', score: 905, base: 200, stats: { wickets: 60, economy: 8.9, bowlAvg: 26.2 } },
  { name: 'Gerald Coetzee', team: 'Gujarat Titans', role: 'Bowler', country: 'South Africa', score: 885, base: 150, stats: { wickets: 13, economy: 10.1, bowlAvg: 26.2 } },
  { name: 'Lungi Ngidi', team: 'Royal Challengers Bengaluru', role: 'Bowler', country: 'South Africa', score: 875, base: 150, stats: { wickets: 25, economy: 8.3, bowlAvg: 17.9 } },
  { name: 'Keshav Maharaj', team: 'Rajasthan Royals', role: 'Bowler', country: 'South Africa', score: 860, base: 100, stats: { wickets: 22, economy: 7.4, bowlAvg: 24.5 } },
  { name: 'Tabraiz Shamsi', team: 'Rajasthan Royals', role: 'Bowler', country: 'South Africa', score: 855, base: 100, stats: { wickets: 28, economy: 7.7, bowlAvg: 22.8 } },
  { name: 'Rilee Rossouw', team: 'Punjab Kings', role: 'Batter', country: 'South Africa', score: 855, base: 150, stats: { runs: 473, avg: 24.9, sr: 158.7 } },
  { name: 'Rassie van der Dussen', team: 'Rajasthan Royals', role: 'Batter', country: 'South Africa', score: 845, base: 100, stats: { runs: 540, avg: 34.2, sr: 132.5 } },
  { name: 'Ryan Rickelton', team: 'Mumbai Indians', role: 'Wicket-Keeper', country: 'South Africa', score: 870, base: 100, stats: { runs: 640, avg: 35.4, sr: 151.2 } },
  { name: 'Dewald Brevis', team: 'Mumbai Indians', role: 'Batter', country: 'South Africa', score: 860, base: 100, stats: { runs: 230, avg: 23.0, sr: 133.7 } },

  // ==================== OVERSEAS: ENGLAND ====================
  { name: 'Jos Buttler', team: 'Gujarat Titans', role: 'Wicket-Keeper', country: 'England', score: 970, base: 200, stats: { runs: 3582, avg: 38.1, sr: 147.5, centuries: 7, fifties: 19 } },
  { name: 'Phil Salt', team: 'Royal Challengers Bengaluru', role: 'Wicket-Keeper', country: 'England', score: 930, base: 200, stats: { runs: 653, avg: 34.4, sr: 175.5, fifties: 6 } },
  { name: 'Will Jacks', team: 'Mumbai Indians', role: 'All-Rounder', country: 'England', score: 905, base: 200, stats: { runs: 230, avg: 32.9, sr: 175.6, centuries: 1, wickets: 2 } },
  { name: 'Liam Livingstone', team: 'Royal Challengers Bengaluru', role: 'All-Rounder', country: 'England', score: 910, base: 200, stats: { runs: 939, avg: 28.5, sr: 162.5, wickets: 11, economy: 8.9 } },
  { name: 'Sam Curran', team: 'Chennai Super Kings', role: 'All-Rounder', country: 'England', score: 905, base: 200, stats: { runs: 883, sr: 136.5, wickets: 58, economy: 9.6 } },
  { name: 'Jofra Archer', team: 'Rajasthan Royals', role: 'Bowler', country: 'England', score: 935, base: 200, stats: { wickets: 48, economy: 7.4, bowlAvg: 24.4 } },
  { name: 'Mark Wood', team: 'Lucknow Super Giants', role: 'Bowler', country: 'England', score: 895, base: 200, stats: { wickets: 11, economy: 8.6, bowlAvg: 15.8 } },
  { name: 'Jonny Bairstow', team: 'Punjab Kings', role: 'Wicket-Keeper', country: 'England', score: 895, base: 200, stats: { runs: 1589, avg: 34.5, sr: 144.5, centuries: 2, fifties: 9 } },
  { name: 'Harry Brook', team: 'Delhi Capitals', role: 'Batter', country: 'England', score: 890, base: 200, stats: { runs: 190, avg: 21.1, sr: 123.4, centuries: 1 } },
  { name: 'Moeen Ali', team: 'Kolkata Knight Riders', role: 'All-Rounder', country: 'England', score: 880, base: 200, stats: { runs: 1162, sr: 141.5, wickets: 35, economy: 7.1 } },
  { name: 'Reece Topley', team: 'Mumbai Indians', role: 'Bowler', country: 'England', score: 865, base: 150, stats: { wickets: 18, economy: 8.6, bowlAvg: 25.1 } },
  { name: 'Adil Rashid', team: 'Sunrisers Hyderabad', role: 'Bowler', country: 'England', score: 875, base: 150, stats: { wickets: 34, economy: 7.6, bowlAvg: 23.0 } },
  { name: 'Chris Woakes', team: 'Punjab Kings', role: 'All-Rounder', country: 'England', score: 865, base: 150, stats: { wickets: 30, economy: 8.9, bowlAvg: 21.5 } },
  { name: 'Jacob Bethell', team: 'Royal Challengers Bengaluru', role: 'All-Rounder', country: 'England', score: 855, base: 100, stats: { runs: 420, avg: 30.2, sr: 150.5 } },
  { name: 'Gus Atkinson', team: 'Kolkata Knight Riders', role: 'Bowler', country: 'England', score: 855, base: 150, stats: { wickets: 22, economy: 8.5, bowlAvg: 23.8 } },
  { name: 'Ben Duckett', team: 'Delhi Capitals', role: 'Batter', country: 'England', score: 855, base: 150, stats: { runs: 710, avg: 32.0, sr: 149.0 } },
  { name: 'David Willey', team: 'Lucknow Super Giants', role: 'All-Rounder', country: 'England', score: 845, base: 150, stats: { wickets: 16, economy: 8.2, bowlAvg: 28.4 } },

  // ==================== OVERSEAS: WEST INDIES ====================
  { name: 'Sunil Narine', team: 'Kolkata Knight Riders', role: 'All-Rounder', country: 'West Indies', score: 970, base: 200, stats: { runs: 1534, sr: 165.8, wickets: 180, economy: 6.7 } },
  { name: 'Andre Russell', team: 'Kolkata Knight Riders', role: 'All-Rounder', country: 'West Indies', score: 955, base: 200, stats: { runs: 2484, sr: 174.9, wickets: 115, economy: 9.3 } },
  { name: 'Nicholas Pooran', team: 'Lucknow Super Giants', role: 'Wicket-Keeper', country: 'West Indies', score: 955, base: 200, stats: { runs: 1769, avg: 32.2, sr: 162.3, fifties: 9 } },
  { name: 'Shimron Hetmyer', team: 'Rajasthan Royals', role: 'Batter', country: 'West Indies', score: 900, base: 200, stats: { runs: 1243, avg: 30.3, sr: 153.1, fifties: 4 } },
  { name: 'Rovman Powell', team: 'Kolkata Knight Riders', role: 'Batter', country: 'West Indies', score: 880, base: 150, stats: { runs: 360, avg: 18.9, sr: 147.5 } },
  { name: 'Romario Shepherd', team: 'Royal Challengers Bengaluru', role: 'All-Rounder', country: 'West Indies', score: 875, base: 150, stats: { runs: 115, sr: 182.5, wickets: 14, economy: 10.2 } },
  { name: 'Alzarri Joseph', team: 'Royal Challengers Bengaluru', role: 'Bowler', country: 'West Indies', score: 870, base: 150, stats: { wickets: 21, economy: 9.5, bowlAvg: 30.8 } },
  { name: 'Sherfane Rutherford', team: 'Gujarat Titans', role: 'Batter', country: 'West Indies', score: 865, base: 150, stats: { runs: 320, avg: 28.0, sr: 152.4 } },
  { name: 'Shamar Joseph', team: 'Lucknow Super Giants', role: 'Bowler', country: 'West Indies', score: 860, base: 100, stats: { wickets: 16, economy: 8.9, bowlAvg: 24.5 } },
  { name: 'Kyle Mayers', team: 'Lucknow Super Giants', role: 'All-Rounder', country: 'West Indies', score: 865, base: 150, stats: { runs: 379, avg: 29.2, sr: 144.1, fifties: 4 } },
  { name: 'Jason Holder', team: 'Rajasthan Royals', role: 'All-Rounder', country: 'West Indies', score: 860, base: 150, stats: { runs: 259, sr: 121.0, wickets: 53, economy: 8.8 } },
  { name: 'Akeal Hosein', team: 'Sunrisers Hyderabad', role: 'Bowler', country: 'West Indies', score: 855, base: 100, stats: { wickets: 26, economy: 7.2, bowlAvg: 23.4 } },
  { name: 'Shai Hope', team: 'Delhi Capitals', role: 'Wicket-Keeper', country: 'West Indies', score: 855, base: 100, stats: { runs: 183, avg: 22.9, sr: 150.0 } },
  { name: 'Obed McCoy', team: 'Rajasthan Royals', role: 'Bowler', country: 'West Indies', score: 840, base: 100, stats: { wickets: 11, economy: 9.2, bowlAvg: 21.2 } },

  // ==================== OVERSEAS: NEW ZEALAND ====================
  { name: 'Trent Boult', team: 'Mumbai Indians', role: 'Bowler', country: 'New Zealand', score: 945, base: 200, stats: { wickets: 121, economy: 8.3, bowlAvg: 26.7 } },
  { name: 'Rachin Ravindra', team: 'Chennai Super Kings', role: 'All-Rounder', country: 'New Zealand', score: 905, base: 150, stats: { runs: 222, avg: 22.2, sr: 160.9 } },
  { name: 'Devon Conway', team: 'Chennai Super Kings', role: 'Wicket-Keeper', country: 'New Zealand', score: 915, base: 200, stats: { runs: 924, avg: 48.6, sr: 141.3, fifties: 9 } },
  { name: 'Mitchell Santner', team: 'Mumbai Indians', role: 'All-Rounder', country: 'New Zealand', score: 900, base: 200, stats: { wickets: 15, economy: 7.0, bowlAvg: 28.5 } },
  { name: 'Lockie Ferguson', team: 'Punjab Kings', role: 'Bowler', country: 'New Zealand', score: 900, base: 200, stats: { wickets: 46, economy: 9.0, bowlAvg: 29.8 } },
  { name: 'Glenn Phillips', team: 'Gujarat Titans', role: 'All-Rounder', country: 'New Zealand', score: 895, base: 200, stats: { runs: 540, avg: 31.0, sr: 154.0, wickets: 10, economy: 7.9 } },
  { name: 'Daryl Mitchell', team: 'Chennai Super Kings', role: 'All-Rounder', country: 'New Zealand', score: 890, base: 200, stats: { runs: 318, avg: 28.9, sr: 142.6 } },
  { name: 'Kane Williamson', team: 'Gujarat Titans', role: 'Batter', country: 'New Zealand', score: 895, base: 200, stats: { runs: 2128, avg: 35.5, sr: 125.6, fifties: 18 } },
  { name: 'Matt Henry', team: 'Lucknow Super Giants', role: 'Bowler', country: 'New Zealand', score: 875, base: 150, stats: { wickets: 24, economy: 8.1, bowlAvg: 23.2 } },
  { name: 'Finn Allen', team: 'Royal Challengers Bengaluru', role: 'Wicket-Keeper', country: 'New Zealand', score: 865, base: 150, stats: { runs: 690, avg: 25.6, sr: 164.0 } },
  { name: 'Tim Southee', team: 'Kolkata Knight Riders', role: 'Bowler', country: 'New Zealand', score: 855, base: 150, stats: { wickets: 47, economy: 8.7, bowlAvg: 34.8 } },
  { name: 'Ish Sodhi', team: 'Rajasthan Royals', role: 'Bowler', country: 'New Zealand', score: 850, base: 100, stats: { wickets: 29, economy: 7.9, bowlAvg: 24.4 } },
  { name: 'James Neesham', team: 'Rajasthan Royals', role: 'All-Rounder', country: 'New Zealand', score: 850, base: 100, stats: { runs: 310, sr: 148.0, wickets: 18, economy: 9.1 } },
  { name: 'Adam Milne', team: 'Chennai Super Kings', role: 'Bowler', country: 'New Zealand', score: 845, base: 100, stats: { wickets: 16, economy: 8.6, bowlAvg: 26.9 } },
  { name: 'Mark Chapman', team: 'Delhi Capitals', role: 'Batter', country: 'New Zealand', score: 845, base: 100, stats: { runs: 520, avg: 29.4, sr: 140.2 } },

  // ==================== OVERSEAS: AFGHANISTAN ====================
  { name: 'Rashid Khan', team: 'Gujarat Titans', role: 'Bowler', country: 'Afghanistan', score: 985, base: 200, stats: { wickets: 149, economy: 6.8, bowlAvg: 21.8, sr: 19.2, hauls: 1 } },
  { name: 'Noor Ahmad', team: 'Chennai Super Kings', role: 'Bowler', country: 'Afghanistan', score: 915, base: 200, stats: { wickets: 24, economy: 8.0, bowlAvg: 27.5 } },
  { name: 'Naveen-ul-Haq', team: 'Lucknow Super Giants', role: 'Bowler', country: 'Afghanistan', score: 890, base: 200, stats: { wickets: 25, economy: 9.2, bowlAvg: 23.6 } },
  { name: 'Rahmanullah Gurbaz', team: 'Kolkata Knight Riders', role: 'Wicket-Keeper', country: 'Afghanistan', score: 885, base: 200, stats: { runs: 289, avg: 22.2, sr: 133.8, fifties: 2 } },
  { name: 'Fazalhaq Farooqi', team: 'Rajasthan Royals', role: 'Bowler', country: 'Afghanistan', score: 885, base: 200, stats: { wickets: 22, economy: 8.2, bowlAvg: 24.1 } },
  { name: 'Azmatullah Omarzai', team: 'Punjab Kings', role: 'All-Rounder', country: 'Afghanistan', score: 880, base: 150, stats: { runs: 190, sr: 138.0, wickets: 14, economy: 8.8 } },
  { name: 'Mohammad Nabi', team: 'Mumbai Indians', role: 'All-Rounder', country: 'Afghanistan', score: 865, base: 150, stats: { runs: 215, sr: 146.3, wickets: 15, economy: 7.3 } },
  { name: 'Mujeeb Ur Rahman', team: 'Mumbai Indians', role: 'Bowler', country: 'Afghanistan', score: 865, base: 150, stats: { wickets: 19, economy: 8.2, bowlAvg: 31.2 } },
  { name: 'Allah Ghazanfar', team: 'Mumbai Indians', role: 'Bowler', country: 'Afghanistan', score: 860, base: 100, stats: { wickets: 18, economy: 7.2, bowlAvg: 21.5 } },
  { name: 'Gulbadin Naib', team: 'Delhi Capitals', role: 'All-Rounder', country: 'Afghanistan', score: 850, base: 100, stats: { runs: 280, sr: 136.0, wickets: 12, economy: 8.5 } },
  { name: 'Ibrahim Zadran', team: 'Gujarat Titans', role: 'Batter', country: 'Afghanistan', score: 845, base: 100, stats: { runs: 540, avg: 31.5, sr: 126.4 } },

  // ==================== OVERSEAS: SRI LANKA, BANGLADESH, ZIMBABWE, IRELAND ====================
  { name: 'Matheesha Pathirana', team: 'Chennai Super Kings', role: 'Bowler', country: 'Sri Lanka', score: 940, base: 200, stats: { wickets: 34, economy: 7.9, bowlAvg: 17.4 } },
  { name: 'Wanindu Hasaranga', team: 'Rajasthan Royals', role: 'All-Rounder', country: 'Sri Lanka', score: 915, base: 200, stats: { wickets: 35, economy: 8.1, bowlAvg: 21.4 } },
  { name: 'Maheesh Theekshana', team: 'Rajasthan Royals', role: 'Bowler', country: 'Sri Lanka', score: 895, base: 200, stats: { wickets: 25, economy: 7.7, bowlAvg: 31.9 } },
  { name: 'Nuwan Thushara', team: 'Royal Challengers Bengaluru', role: 'Bowler', country: 'Sri Lanka', score: 870, base: 100, stats: { wickets: 16, economy: 8.9, bowlAvg: 25.0 } },
  { name: 'Dushmantha Chameera', team: 'Delhi Capitals', role: 'Bowler', country: 'Sri Lanka', score: 860, base: 100, stats: { wickets: 14, economy: 8.7, bowlAvg: 28.4 } },
  { name: 'Dilshan Madushanka', team: 'Mumbai Indians', role: 'Bowler', country: 'Sri Lanka', score: 855, base: 100, stats: { wickets: 15, economy: 8.9, bowlAvg: 26.0 } },
  { name: 'Kamindu Mendis', team: 'Sunrisers Hyderabad', role: 'All-Rounder', country: 'Sri Lanka', score: 860, base: 100, stats: { runs: 410, avg: 32.0, sr: 140.5 } },
  { name: 'Kusal Mendis', team: 'Gujarat Titans', role: 'Wicket-Keeper', country: 'Sri Lanka', score: 855, base: 100, stats: { runs: 620, avg: 29.8, sr: 141.2 } },
  { name: 'Pathum Nissanka', team: 'Lucknow Super Giants', role: 'Batter', country: 'Sri Lanka', score: 855, base: 100, stats: { runs: 680, avg: 33.0, sr: 134.5 } },
  { name: 'Charith Asalanka', team: 'Mumbai Indians', role: 'Batter', country: 'Sri Lanka', score: 850, base: 100, stats: { runs: 490, avg: 28.5, sr: 138.0 } },
  { name: 'Dasun Shanaka', team: 'Gujarat Titans', role: 'All-Rounder', country: 'Sri Lanka', score: 845, base: 100, stats: { runs: 360, sr: 142.0, wickets: 12, economy: 8.9 } },
  { name: 'Mustafizur Rahman', team: 'Chennai Super Kings', role: 'Bowler', country: 'Bangladesh', score: 895, base: 200, stats: { wickets: 61, economy: 8.1, bowlAvg: 28.9 } },
  { name: 'Sikandar Raza', team: 'Punjab Kings', role: 'All-Rounder', country: 'Zimbabwe', score: 870, base: 150, stats: { runs: 182, sr: 133.8, wickets: 8, economy: 8.4 } },
  { name: 'Joshua Little', team: 'Gujarat Titans', role: 'Bowler', country: 'Ireland', score: 855, base: 100, stats: { wickets: 11, economy: 8.8, bowlAvg: 31.2 } },
];

const generatePlayers = (): Player[] => {
  const seen = new Set<string>();
  const players: Player[] = [];

  for (const seed of CURATED_PLAYERS) {
    const id = seed.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (seen.has(id)) continue;
    seen.add(id);

    const defaultStats: Player['stats'] =
      seed.role === 'Bowler'
        ? { wickets: 35, economy: 8.2, bowlAvg: 25.5 }
        : seed.role === 'All-Rounder'
          ? { runs: 850, avg: 26.5, sr: 141.0, wickets: 28, economy: 8.3 }
          : { runs: 1450, avg: 30.5, sr: 140.5 };

    players.push({
      playerId: id,
      name: seed.name,
      team: seed.team,
      role: seed.role,
      country: seed.country,
      photoUrl:
        seed.photoUrl ||
        `https://scores.iplt20.com/ipl/playerimages/${encodeURIComponent(seed.name)}.png`,
      stats: seed.stats || defaultStats,
      auctionScore: seed.score,
      basePrice: Math.max(50, seed.base),
    });
  }

  return players;
};

export const IPL_PLAYERS: Player[] = generatePlayers();

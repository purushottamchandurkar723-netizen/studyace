const fs = require('fs');
let content = fs.readFileSync('src/components/LiveClassPlayer.tsx', 'utf8');

const target = `        if (data.activePoll) {
          if (!activePoll || activePoll.pollId !== data.activePoll.pollId) {
            setActivePoll(data.activePoll);
            setMyVote(null);
            setHasVoted(false);
          }
        } else {
          setActivePoll(null);
          setMyVote(null);
          setHasVoted(false);
        }`;

const replacement = `        if (data.activePoll) {
          setActivePoll((prev: any) => {
            if (!prev || prev.pollId !== data.activePoll.pollId) {
              setMyVote(null);
              setHasVoted(false);
              return data.activePoll;
            }
            return prev;
          });
        } else {
          setActivePoll(null);
          setMyVote(null);
          setHasVoted(false);
        }`;

content = content.replace(target, replacement);
fs.writeFileSync('src/components/LiveClassPlayer.tsx', content);

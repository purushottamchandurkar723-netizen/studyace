const fs = require('fs');

// Fix LiveStudioModal
let studio = fs.readFileSync('src/components/LiveStudioModal.tsx', 'utf8');

studio = studio.replace(
  "if (videoRef.current) {\n          videoRef.current.srcObject = mediaStream;\n        }",
  "if (videoRef.current) {\n          videoRef.current.srcObject = mediaStream;\n        }"
); // keep the original
studio = studio.replace(
  "const isInitialLoad = useRef(true);",
  `const isInitialLoad = useRef(true);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [isLive, stream, presentation]);`
);
fs.writeFileSync('src/components/LiveStudioModal.tsx', studio);


// Fix LiveClassPlayer
let player = fs.readFileSync('src/components/LiveClassPlayer.tsx', 'utf8');
player = player.replace(
  "setupSimulatedStream();",
  `setupSimulatedStream();
  }, []);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [presentation, stream]);`
);

player = player.replace(
  "  }, [cls.id, activePoll]);",
  "  }, [cls.id]); // removed activePoll to prevent re-subscriptions"
);

fs.writeFileSync('src/components/LiveClassPlayer.tsx', player);

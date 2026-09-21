for file in src/components/*.tsx; do
  sed -i "s/from 'firebase\/firestore'/from '..\/lib\/firebase'/g" "$file"
done

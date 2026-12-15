javascripture.api.search = {
	types: [ 'word', 'lemma', 'morph' ],
	results: {
		//helper object for storing results
		references: [], //used to create an array of references
		matches: {}, //used to keep track of which word has been matched when searching - for when you need to match more than one word
	},
	getReferences: function ( parameters, data ) {
		var self = this;
		// A copy, because the page finds the search these results belong to by
		// the parameters it sent.
		var search = self.parsePhrases(
			parameters.phrase
				? // All the words are one phrase.
				  '"' +
						( parameters.word || '' ).replace( /["“”„«»]/g, ' ' ) +
						'"'
				: parameters.word
		);
		self.phrases = search.phrases;
		self.parameters = Object.assign( {}, parameters, {
			word: self.cleanSearchWords( search.words ),
		} );
		self.data = data;
		this.lookForTerm();
		return self.results.references;
	},
	// Ignore punctuation attached to a word: "earth—", "“Why", "said,", and
	// match the apostrophes keyboards type (') with the ones in the text (’).
	cleanWord: function ( word ) {
		return word
			.replace( /^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '' )
			.replace( /’/g, "'" );
	},
	// Clean each word searched for in the same way as the text, dropping any
	// that were only punctuation.
	cleanSearchWords: function ( words ) {
		return ( words || '' )
			.split( ' ' )
			.map( this.cleanWord )
			.filter( Boolean )
			.join( ' ' );
	},
	// Chinese, Japanese, Thai, Lao, Khmer and Burmese don't put spaces between
	// words, so there are no whole words to match.
	hasSpacesBetweenWords: function ( text ) {
		return ! /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u.test(
			text
		);
	},
	// Whether the text has the term with no letters, accents or numbers joined
	// to either end: "lord" is in "lord's" and "l'éternel" has "éternel", but
	// "lord" isn't in "lords".
	hasWholeWord: function ( text, term ) {
		var index = text.indexOf( term );
		while ( index > -1 ) {
			if (
				! /[\p{L}\p{M}\p{N}\u200c\u200d]$/u.test(
					text.slice( 0, index )
				) &&
				! /^[\p{L}\p{M}\p{N}\u200c\u200d]/u.test(
					text.slice( index + term.length )
				)
			) {
				return true;
			}
			index = text.indexOf( term, index + 1 );
		}
		return false;
	},
	// Take the phrases in quotation marks out of the words searched for.
	parsePhrases: function ( words ) {
		var self = this,
			phrases = [];
		var otherWords = ( words || '' ).replace(
			/["“”„«»]([^"“”„«»]*)["“”„«»]/g,
			function ( match, text ) {
				var spaced = self.hasSpacesBetweenWords( text );
				var phrase = self.getPhraseText( text, spaced ).text;
				if ( phrase.trim() ) {
					phrases.push( { text: phrase, spaced: spaced } );
				}
				return ' ';
			}
		);
		return { phrases: phrases, words: otherWords };
	},
	// The text as phrases are compared: lower case words with no punctuation,
	// and one space around each (or none, for scripts without spaces).
	// Positions gives where each character came from, if asked for.
	getPhraseText: function ( text, spaced, withPositions ) {
		var words = text
			.toLowerCase()
			.replace( /’/g, "'" )
			.matchAll(
				/[\p{L}\p{M}\p{N}\u200c\u200d]+(?:'[\p{L}\p{M}\p{N}\u200c\u200d]+)*/gu
			);
		var result = spaced ? ' ' : '',
			positions = spaced ? [ 0 ] : [];
		for ( var word of words ) {
			result += word[ 0 ] + ( spaced ? ' ' : '' );
			if ( withPositions ) {
				for ( var i = 0; i < word[ 0 ].length; i++ ) {
					positions.push( word.index + i );
				}
				if ( spaced ) {
					positions.push( word.index + word[ 0 ].length );
				}
			}
		}
		return { text: result, positions: positions };
	},
	// Find the phrases in a verse. Returns, for each one found, its number,
	// the position of the word it ends in, and the details of its words.
	findPhrases: function ( verse ) {
		var self = this;
		if ( ! self.phrases.length || ! Array.isArray( verse ) ) {
			return [];
		}

		// Join the verse's words, noting where each one ends.
		var text = '',
			ends = [];
		verse.forEach( function ( word ) {
			var wordText = typeof word === 'string' ? word : word && word[ 0 ];
			// Hebrew prefixes are stored with a slash after them: ב/ראשית.
			wordText = String( wordText || '' )
				.toLowerCase()
				.replace( /([\u0590-\u05ff])\/(?=[\u0590-\u05ff])/g, '$1' );
			// ’s can be stored apart from the word it belongs to.
			text += ( /^’\p{Ll}/u.test( wordText ) ? '' : ' ' ) + wordText;
			ends.push( text.length );
		} );

		var found = [];
		self.phrases.forEach( function ( phrase, number ) {
			if (
				! self
					.getPhraseText( text, phrase.spaced )
					.text.includes( phrase.text )
			) {
				return;
			}
			var verseText = self.getPhraseText( text, phrase.spaced, true );
			// Leave out the spaces around the phrase.
			var edge = phrase.spaced ? 1 : 0;
			var index = verseText.text.indexOf( phrase.text );
			var start = verseText.positions[ index + edge ];
			var end =
				verseText.positions[ index + phrase.text.length - 1 - edge ];
			var first = ends.findIndex( function ( wordEnd ) {
				return start < wordEnd;
			} );
			var last = ends.findIndex( function ( wordEnd ) {
				return end < wordEnd;
			} );
			found.push( {
				number: number,
				last: last,
				details: verse
					.slice( first, last + 1 )
					.map( self.getMatchDetail ),
			} );
		} );
		return found;
	},
	getMatchDetail: function ( word ) {
		var isString = typeof word === 'string';
		return {
			word: isString ? word : word[ 0 ],
			strongsNumber: isString ? null : word[ 1 ],
			morphology: isString ? null : word[ 2 ],
		};
	},
	doesDataMatchTerm: function ( type, data, term ) {
		var self = this;
		data = data.toLowerCase();
		term = term.toLowerCase();
		if ( type === 'word' ) {
			data = self.cleanWord( data );
		}
		if ( data === term ) {
			//exact match
			return true;
		}
		/*this get very complex
		if (data.indexOf( ' ' + term + ' ') > -1 ) { //part of a string
			return true;
		}
		if (data.indexOf( ' ' + term + ',') > -1 ) { //part of a string
			return true;
		}
		if (data.indexOf( ' ' + term + '.') > -1 ) { //part of a string
			return true;
		}
		if (data.indexOf( ' ' + term + ';') > -1 ) { //part of a string
			return true;
		}
		if (data.indexOf( ' ' + term + ':') > -1 ) { //part of a string
			return true;
		}
		if (data.indexOf( term + ' ') === 0 ) { //start of a string
			return true;
		}
		if (data.indexOf( ' ' + term) === 0 ) { //start of a string
			return true;
		}*/
		if ( type === 'word' ) {
			// Words are matched as they're typed, not as patterns.
			// Korean joins particles to words: 하나님 (God) is usually 하나님이,
			// 하나님의 and so on, so it's matched inside words too.
			return self.parameters.strict &&
				self.hasSpacesBetweenWords( term ) &&
				! /\p{Script=Hangul}/u.test( term )
				? self.hasWholeWord( data, term )
				: data.includes( term );
		}
		//skip this for lemma
		return type !== 'lemma' && data.search( term ) > -1;
	},
	resetMatches: function () {
		this.results.matches = {};
	},
	addReference: function (
		bookName,
		chapterNumber,
		verseNumber,
		matchDetails
	) {
		this.results.references.push( {
			reference:
				bookName +
				'.' +
				( chapterNumber + 1 ) +
				'.' +
				( verseNumber + 1 ),
			matchDetails: matchDetails || null,
		} );
	},
	lookForTerm: function () {
		var self = this;
		//if ( 'undefined' === typeof language ) {
		//	language = self.inferLanguage( self.parameters );
		//}

		var dataSource = self.data;
		self.results.references = [];
		self.resetMatches();

		var booksToSearch = allBooks;
		booksToSearch.forEach( function ( bookName, bookNumber ) {
			self.searchInABook(
				dataSource,
				bookName,
				bookNumber,
				booksToSearch
			);
		} );
	},
	searchInABook: function (
		dataSource,
		bookName,
		bookNumber,
		booksToSearch
	) {
		var self = this,
			parameters = self.parameters,
			book = dataSource[ bookName ];

		if ( ! book ) {
			return;
		}

		//work out how many terms there are
		var termsLength = self.phrases.length;
		for ( var typeKey in self.types ) {
			var type = self.types[ typeKey ],
				termString = parameters[ type ];

			if ( termString !== undefined && termString !== '' ) {
				var terms = termString.split( ' ' );
				termsLength = termsLength + terms.length;
			}
		}

		book.forEach( function ( chapter, chapterNumber ) {
			if (
				parameters.range === 'chapter' &&
				parameters.clusivity === 'exclusive'
			) {
				//only need to do this for exclusive searches
				self.resetMatches();
			}
			chapter.forEach( function ( verse, verseNumber ) {
				if (
					parameters.range === 'verse' &&
					parameters.clusivity === 'exclusive'
				) {
					//only need to do this for exclusive searches
					self.resetMatches();
				}

				if ( typeof verse === 'string' ) {
					verse = verse.split( ' ' );
				}

				if ( verse ) {
					var phrasesFound = self.findPhrases( verse );

					verse.forEach( function ( word, wordNumber ) {
						if (
							parameters.range === 'word' &&
							parameters.clusivity === 'exclusive'
						) {
							//only need to do this for exclusive searches
							self.resetMatches();
						}

						var matchesLength, termString;

						phrasesFound.forEach( function ( phrase ) {
							if ( phrase.last !== wordNumber ) {
								return;
							}
							if ( parameters.clusivity === 'exclusive' ) {
								// Words never contain a quotation mark here, so
								// this can't be the same as one of them.
								self.results.matches[ '"' + phrase.number ] =
									phrase.details;
							} else {
								self.addReference(
									bookName,
									chapterNumber,
									verseNumber,
									phrase.details
								);
							}
						} );

						//now loop through types
						self.types.forEach( function ( type, typeKey ) {
							//							var type = self.types[typeKey];
							termString = parameters[ type ];

							if (
								self.areTheTermStringAndWordObjectAreGoodToSearch(
									termString,
									word,
									typeKey
								)
							) {
								if ( word[ typeKey ] ) {
									var terms = termString.split( ' ' );
									var wordTypes;
									if ( typeof word === 'string' ) {
										wordTypes = word;
									} else {
										wordTypes = word[ typeKey ];
									}
									wordTypes = wordTypes.split( / |\// ); //because sometimes words have spaces in them and lemma/morph sometimes have slashes now

									wordTypes.forEach( function ( wordType ) {
										terms.forEach( function ( term ) {
											if (
												self.doesDataMatchTerm(
													type,
													wordType,
													term
												)
											) {
												var matchDetail =
													self.getMatchDetail( word );

												if (
													parameters.clusivity ===
													'exclusive'
												) {
													self.results.matches[
														term
													] = matchDetail;
												} else {
													self.addReference(
														bookName,
														chapterNumber,
														verseNumber,
														matchDetail
													);
												}
											}
										} );
									} );
								}
							}
						} );

						//terms are combined for exclusive searches here
						if ( parameters.clusivity === 'exclusive' ) {
							matchesLength = 0;

							//						$.each(self.results.matches, function () {
							//							matchesLength++;
							//						});
							matchesLength = Object.keys(
								self.results.matches
							).length;

							if (
								matchesLength > 0 &&
								matchesLength >= termsLength
							) {
								// Collect all match details from the matches object.
								// Phrases have a list of them.
								var allMatches = Object.keys(
									self.results.matches
								).reduce( function ( all, key ) {
									return all.concat(
										self.results.matches[ key ]
									);
								}, [] );

								self.addReference(
									bookName,
									chapterNumber,
									verseNumber,
									allMatches.length > 1
										? allMatches
										: allMatches[ 0 ]
								);
								self.resetMatches(); //not sure if resetting is the right thing to do here - need to work out how to count matches in the same verse mulipule times
							}
						}
					} );
				}
			} );
		} );
		if ( bookNumber === booksToSearch.length - 1 ) {
			//			self.deferred.resolve();
		}
	},
	standarizeWordEndings: function ( word ) {
		return word.replace( /ם/gi, 'מ' );
	},
	inferLanguage: function ( parameters ) {
		var language = 'kjv';
		if ( parameters.lemma.substr( 0, 1 ) === 'H' ) {
			language = 'hebrew';
		}
		if ( parameters.lemma.substr( 0, 1 ) === 'G' ) {
			language = 'greek';
		}
		return language;
	},
	areTheTermStringAndWordObjectAreGoodToSearch: function (
		termString,
		wordObject,
		typeKey
	) {
		return (
			termString !== undefined &&
			termString !== '' &&
			wordObject !== undefined &&
			typeof wordObject[ typeKey ] !== 'undefined'
		); //sometimes wordObjects are undefined in hebrew
	},
	countResults: function () {
		return this.results.references.length;
	},
};

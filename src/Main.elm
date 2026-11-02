module Main exposing (main)

import Browser
import Color
import Css exposing (..)
import Css.Global
import Html.Styled as Html exposing (Html)
import Html.Styled.Attributes as Attr exposing (css)
import Html.Styled.Events exposing (onClick)
import Http
import Json.Decode as Decode exposing (Decoder)
import Palette
import RecordSetter exposing (..)


type alias Workout =
    { name : String
    , label : String
    }


type alias Model =
    { workouts : List Workout
    , pending : Bool
    , error : Maybe String
    }


type Msg
    = WorkoutsLoaded (Result String (List Workout))
    | Operate String
    | ActionFinished (Result String ())


main : Program () Model Msg
main =
    Browser.element
        { init =
            \_ ->
                ( { workouts = [], pending = False, error = Nothing }
                , request "GET"
                    "/workouts"
                    (Decode.list
                        (Decode.map2 Workout
                            (Decode.field "name" Decode.string)
                            (Decode.field "label" Decode.string)
                        )
                    )
                    WorkoutsLoaded
                )
        , update = update
        , view = view >> Html.toUnstyled
        , subscriptions = \_ -> Sub.none
        }


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        WorkoutsLoaded result ->
            case result of
                Ok workouts ->
                    ( model |> s_workouts workouts, Cmd.none )

                Err message ->
                    ( model |> s_error (Just (message ++ " ページを再読み込みしてください。")), Cmd.none )

        Operate path ->
            if model.pending then
                ( model, Cmd.none )

            else
                ( model |> s_pending True |> s_error Nothing
                , request "POST" path (Decode.succeed ()) ActionFinished
                )

        ActionFinished result ->
            case result of
                Ok () ->
                    ( model |> s_pending False, Cmd.none )

                Err message ->
                    ( model |> s_pending False |> s_error (Just message), Cmd.none )


request : String -> String -> Decoder a -> (Result String a -> Msg) -> Cmd Msg
request method url decoder toMsg =
    Http.request
        { method = method
        , headers = []
        , url = url
        , body = Http.emptyBody
        , expect =
            Http.expectStringResponse toMsg
                (\response ->
                    case response of
                        Http.GoodStatus_ _ body ->
                            Decode.decodeString decoder body
                                |> Result.mapError (\_ -> "サーバーからの応答を読み取れませんでした。")

                        Http.BadStatus_ metadata body ->
                            Err
                                (Decode.decodeString (Decode.field "error" Decode.string) body
                                    |> Result.withDefault ("操作に失敗しました。HTTP " ++ String.fromInt metadata.statusCode)
                                )

                        Http.Timeout_ ->
                            Err "応答がありません。操作が届いたか不明な場合は停止してください。"

                        Http.NetworkError_ ->
                            Err "Pi に接続できません。"

                        Http.BadUrl_ _ ->
                            Err "接続先の URL が正しくありません。"
                )
        , timeout = Just 5000
        , tracker = Nothing
        }


view : Model -> Html Msg
view model =
    Html.div []
        [ Css.Global.global
            [ Css.Global.everything [ boxSizing borderBox ]
            , Css.Global.body
                [ margin zero
                , backgroundColor Palette.canvas.background
                , color Palette.canvas.foreground
                , fontFamilies [ "system-ui", "sans-serif" ]
                ]
            ]
        , Html.main_
            [ css [ maxWidth (px 520), margin2 zero auto, padding2 (px 32) (px 20) ] ]
            [ Html.h1 [ css [ fontSize (px 24), marginBottom (px 24) ] ] [ Html.text "トレーニング" ]
            , Html.div [ css [ displayFlex, flexDirection column, property "gap" "12px" ] ]
                (List.map
                    (\workout ->
                        Html.button
                            [ onClick (Operate ("/run/" ++ workout.name))
                            , Attr.disabled model.pending
                            , css
                                [ minHeight (px 56)
                                , padding (px 16)
                                , border zero
                                , borderRadius (px 12)
                                , backgroundColor Palette.primary.background
                                , color Palette.primary.foreground
                                , fontSize (px 18)
                                , cursor pointer
                                , disabled [ opacity (num 0.4), cursor notAllowed ]
                                ]
                            ]
                            [ Html.text (workout.label ++ "を開始") ]
                    )
                    model.workouts
                )
            , Html.button
                [ onClick (Operate "/stop")
                , Attr.disabled model.pending
                , css
                    [ width (pct 100)
                    , minHeight (px 56)
                    , marginTop (px 28)
                    , padding (px 16)
                    , border zero
                    , borderRadius (px 12)
                    , backgroundColor Palette.stop.background
                    , color Palette.stop.foreground
                    , fontSize (px 18)
                    , cursor pointer
                    , disabled [ opacity (num 0.4), cursor notAllowed ]
                    ]
                ]
                [ Html.text "停止" ]
            , Html.div [ Attr.attribute "role" "alert" ]
                (case model.error of
                    Nothing ->
                        []

                    Just message ->
                        [ Html.p [ css [ color Color.danger, lineHeight (num 1.6) ] ] [ Html.text message ] ]
                )
            ]
        ]
